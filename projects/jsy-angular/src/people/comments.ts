import {
  afterRenderEffect,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  model,
  numberAttribute,
  output,
  signal,
  viewChild,
  viewChildren,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyDialog, JsyDialogTitle } from "../dialog";
import { uniqueId } from "../ids";
import { injectLabels, type JsyCommentLabels } from "../labels";
import {
  COMMENT_WORDS,
  commentId,
  JsyComment,
  type JsyCommentData,
  type JsyCommentSend,
} from "./comment";
import { type JsyCommentAction, readableComments } from "./comment-state";
import { JsyComposer } from "./composer";

export interface JsyChoiceItem {
  readonly id: string;
  readonly label: string;
}

export interface JsyCommentReport {
  readonly id: string;
  /** The ID of the reason. */
  readonly reason: string;
}

/** The replies under one comment. They open again when someone adds one. */
@Component({
  selector: "details[jsyReplies]",
  host: {
    class: "jsy-comment__thread jsy-disclosure jsy-disclosure--quiet",
    "[open]": "opened()",
    "(toggle)": "toggled($event)",
  },
  template: `<summary>{{ label() }}</summary><ng-content/>`,
})
class Replies {
  /** The ID of the comment above them. */
  readonly thread = input.required<string>({ alias: "jsyReplies" });
  readonly label = input.required<string>();
  readonly opened = signal(true);

  protected toggled(event: Event) {
    // Another disclosure inside sends the same event.
    if (event.target === event.currentTarget)
      this.opened.set((event.currentTarget as HTMLDetailsElement).open);
  }
}

/** Comments with one level of replies, a field for a new one and everything people do with them. */
@Component({
  selector: "section[jsyComments]",
  imports: [JsyButton, JsyComment, JsyComposer, JsyDialog, JsyDialogTitle, Replies],
  host: { class: "jsy-comments", "[attr.aria-labelledby]": "id" },
  template: `
    <div class="jsy-cluster jsy-cluster--between">
      <h2 [id]="id" [attr.aria-level]="headingLevel()">{{ words().title }} <span class="jsy-count">{{ total() ?? readable() }}</span></h2>
      @if (orders().length) {
        <label class="jsy-cluster"><span class="jsy-text-muted">{{ words().order }}</span>
          <select #select class="jsy-select jsy-select--fit" (change)="order.set(select.value)">
            @for (item of orders(); track item.id) {
              <option [value]="item.id" [attr.selected]="item.id === order() ? '' : null" [selected]="item.id === order()">{{ item.label }}</option>
            }
          </select>
        </label>
      }
    </div>
    @if (send(); as deliver) {
      <form jsyComposer [label]="words().write" [placeholder]="words().placeholder" [button]="words().comment"
        [send]="publish" [limit]="limit()" [keepAs]="keepAs()"></form>
    }
    <ng-content/>
    @if (comments().length) {
      <ol class="jsy-comments__list" [id]="id + '-list'">
        @for (comment of comments(); track comment.id; let place = $index) {
          <li>
            <article #row [jsyComment]="comment" [send]="send()" [actions]="actions()" [href]="href()" [limit]="limit()"
              [keepAs]="keepAs()" [labels]="labels()" (helpfulChange)="helpfulChange.emit({ id: comment.id, helpful: $event })"
              (hiddenChange)="hiddenChange.emit({ id: comment.id, hidden: $event })" (deleteRequested)="remove(comment.id, place)"
              (reportRequested)="report(comment.id)" (answered)="tell($event); unfold(comment.id)"></article>
            @if (comment.replies?.length) {
              <details [jsyReplies]="comment.id" [label]="words().replies(comment.replies?.length ?? 0)">
                <ol class="jsy-comment__replies">
                  @for (reply of comment.replies; track reply.id) {
                    <li>
                      <article small [jsyComment]="reply" [send]="send()" [actions]="actions()" [href]="href()" [limit]="limit()"
                        [keepAs]="keepAs()" [labels]="labels()" (helpfulChange)="helpfulChange.emit({ id: reply.id, helpful: $event })"
                        (hiddenChange)="hiddenChange.emit({ id: reply.id, hidden: $event })" (deleteRequested)="remove(reply.id, place)"
                        (reportRequested)="report(reply.id)" (answered)="tell($event)"></article>
                    </li>
                  }
                </ol>
              </details>
            }
          </li>
        }
      </ol>
    } @else {
      <p class="jsy-text-muted">{{ words().none }}</p>
    }
    @if (loadMore()) {
      <div class="jsy-cluster">
        <button jsyButton type="button" [busy]="loading()" [attr.aria-controls]="id + '-list'" (click)="older()">{{ words().older }}</button>
        @if (missed()) { <span class="jsy-status jsy-status--negative" role="alert">{{ words().olderFailed }}</span> }
      </div>
    }
    <dialog jsyDialog class="jsy-dialog--compact" [opened]="!!reported()" (closeRequested)="reported.set(null)">
      <form (submit)="sendReport($event)">
        <header class="jsy-dialog__header"><h2 jsyDialogTitle>{{ words().reportTitle }}</h2></header>
        <div class="jsy-dialog__body jsy-stack">
          <fieldset class="jsy-choices">
            <legend>{{ words().reportQuestion }}</legend>
            @for (reason of choices(); track reason.id) {
              <label class="jsy-choice"><input type="radio" class="jsy-radio" [name]="id" [value]="reason.id"
                [checked]="reason.id === chosen()" (change)="chosen.set(reason.id)"> {{ reason.label }}</label>
            }
          </fieldset>
          <p class="jsy-text-muted">{{ words().reportNote }}</p>
        </div>
        <footer class="jsy-dialog__footer">
          <button jsyButton type="button" (click)="reported.set(null)">{{ words().cancel }}</button>
          <button jsyButton type="submit" variant="primary">{{ words().reportSend }}</button>
        </footer>
      </form>
    </dialog>
    <output class="jsy-sr-only">{{ spoken() }}</output>
  `,
})
export class JsyComments {
  readonly comments = input.required<readonly JsyCommentData[]>({ alias: "jsyComments" });
  /** Sends a comment, a reply or an edit. Leave it out for someone who may only read. */
  readonly send = input<JsyCommentSend | null>(null);
  /** All comments on the server, when only some are loaded. */
  readonly total = input<number | null>(null);
  /** Loads older comments. Null when all are here. */
  readonly loadMore = input<(() => Promise<unknown>) | null>(null);
  /** The most characters that the server takes. */
  readonly limit = input<number | null>(null);
  /** Keep drafts on this device under this name, such as "comments-north-basin". */
  readonly keepAs = input<string | null>(null);
  /** The address of a comment by its ID. It ends in "#comment-" and the ID. */
  readonly href = input<((id: string) => string) | null>(null);
  /** Only these actions. By default people reply, find helpful, edit, delete, hide and report. */
  readonly actions = input<readonly JsyCommentAction[] | null>(null);
  readonly orders = input<readonly JsyChoiceItem[]>([]);
  readonly order = model<string | null>(null);
  /** What people can choose in a report. */
  readonly reasons = input<readonly JsyChoiceItem[] | null>(null);
  readonly headingLevel = input(2, { transform: numberAttribute });
  readonly labels = input<Partial<JsyCommentLabels>>({});
  readonly helpfulChange = output<{ readonly id: string; readonly helpful: boolean }>();
  readonly hiddenChange = output<{ readonly id: string; readonly hidden: boolean }>();
  /** Ask with JsyConfirm or offer Undo with JsyNotify, then pass the new list. */
  readonly deleteRequested = output<string>();
  readonly reportRequested = output<JsyCommentReport>();

  protected readonly id = uniqueId("comments");
  protected readonly words = injectLabels("comments", COMMENT_WORDS, this.labels);
  protected readonly readable = computed(() => readableComments(this.comments()));
  protected readonly choices = computed<readonly JsyChoiceItem[]>(() => {
    const words = this.words();
    const usual = ["unkind", "private", "spam"] as const;
    return this.reasons() ?? usual.map((id) => ({ id, label: words[id] }));
  });
  protected readonly loading = signal(false);
  protected readonly missed = signal(false);
  protected readonly reported = signal<string | null>(null);
  protected readonly chosen = signal<string | null>(null);
  protected readonly spoken = signal("");
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly rows = viewChildren<string, JsyComment>("row", { read: JsyComment });
  private readonly threads = viewChildren(Replies);
  private readonly composer = viewChild(JsyComposer);
  /** The comments that were here before the older ones. */
  private before: ReadonlySet<string> | null = null;
  private removed: { readonly id: string; readonly place: number } | null = null;

  constructor() {
    afterRenderEffect(() => {
      const comments = this.comments();
      const { before, removed } = this;
      if (before) {
        const first = comments.findIndex(({ id }) => !before.has(id));
        if (first >= 0) {
          this.before = null;
          this.goOn(() => this.rows()[first]);
        }
      }
      if (removed) {
        const left = comments
          .flatMap((comment) => [comment, ...(comment.replies ?? [])])
          .find(({ id }) => id === removed.id);
        if (left && left.state !== "removed") return;
        this.removed = null;
        const page = this.host.ownerDocument;
        this.goOn(
          () =>
            page.getElementById(commentId(removed.id)) ??
            this.rows()[Math.min(removed.place, comments.length - 1)] ??
            this.composer(),
        );
      }
    });
  }

  protected readonly publish = async (text: string) => {
    this.tell(await this.send()?.({ kind: "comment", text }));
  };

  protected tell(result: unknown) {
    this.say(result === "waiting" ? this.words().sentWaiting : this.words().published);
  }

  protected unfold(id: string) {
    this.threads()
      .find((replies) => replies.thread() === id)
      ?.opened.set(true);
  }

  protected remove(id: string, place: number) {
    this.removed = { id, place };
    this.deleteRequested.emit(id);
  }

  protected report(id: string) {
    this.chosen.set(this.choices()[0]?.id ?? null);
    this.reported.set(id);
  }

  protected sendReport(event: Event) {
    event.preventDefault();
    const id = this.reported();
    const reason = this.chosen();
    this.reported.set(null);
    if (id === null || reason === null) return;
    this.reportRequested.emit({ id, reason });
    this.say(this.words().reported);
  }

  protected async older() {
    const load = this.loadMore();
    if (!load || this.loading()) return;
    this.before = new Set(this.comments().map(({ id }) => id));
    this.missed.set(false);
    this.loading.set(true);
    try {
      await load();
    } catch {
      this.before = null;
      this.missed.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  // The same words twice are news only when they were gone in between.
  private say(text: string) {
    this.spoken.set("");
    setTimeout(() => this.spoken.set(text), 50);
  }

  /** Move focus after a change, unless the reader has gone somewhere else. */
  private goOn(target: () => { focus(): void } | undefined) {
    const page = this.host.ownerDocument;
    const { activeElement, body } = page;
    // A question about the deletion may still be open. It gives focus back when it closes.
    const dialog = activeElement?.closest("dialog:modal");
    if (dialog && !this.host.contains(dialog))
      dialog.addEventListener("close", () => setTimeout(() => this.goOn(target)), { once: true });
    else if (activeElement === body || this.host.contains(activeElement)) target()?.focus();
  }
}
