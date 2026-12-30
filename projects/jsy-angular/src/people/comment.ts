import {
  arrowUpIcon,
  copyIcon,
  deleteIcon,
  editIcon,
  eyeOffIcon,
  warningIcon,
} from "@24vlh/jsy-css/icons/core.js";
import {
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { counted } from "../amounts";
import { JsyButton } from "../button";
import { JsyIcon, type JsyIconData } from "../icon";
import { injectLabels, type JsyCommentLabels } from "../labels";
import { injectLinkFollower } from "../links";
import { type JsyCommand, JsyMenuButton } from "../menu-button";
import { JsyAvatar, type JsyPersonData } from "../person";
import { JsyTime } from "../time";
import { commentActions, isLong, type JsyCommentAction } from "./comment-state";
import { JsyComposer } from "./composer";

export interface JsyCommentData {
  readonly id: string;
  readonly author: JsyPersonData;
  /** Such as "Author" or "Harbour team". */
  readonly role?: string;
  readonly time: Date | string | number;
  /** Shown as text, whatever it holds. */
  readonly text: string;
  readonly edited?: boolean;
  /** "waiting" for approval, "removed" by the team or "hidden" by the reader. */
  readonly state?: "published" | "waiting" | "removed" | "hidden";
  /** Why it was removed. */
  readonly note?: string;
  /** Written by the person who reads. */
  readonly own?: boolean;
  /** Replaces the usual actions, for example for a moderator. */
  readonly actions?: readonly JsyCommentAction[];
  readonly helpful?: number;
  /** The reader found it helpful. */
  readonly foundHelpful?: boolean;
  readonly reported?: boolean;
  /** One level. A reply to a reply belongs into the same list. */
  readonly replies?: readonly JsyCommentData[];
}

export interface JsyCommentDraft {
  readonly kind: "comment" | "reply" | "edit";
  readonly text: string;
  /** The comment that is answered or changed. */
  readonly id?: string;
}

/** Send the words to the server. Return "waiting" when someone has to approve them first. */
export type JsyCommentSend = (draft: JsyCommentDraft) => Promise<unknown>;

export const COMMENT_WORDS: JsyCommentLabels = {
  title: "Comments",
  write: "Write a comment",
  placeholder: "Ask a question or say what you think",
  comment: "Comment",
  reply: "Reply",
  replyTo: (name) => `Reply to ${name}`,
  replies: (count) => (count === 1 ? "1 reply" : `${counted(count)} replies`),
  helpful: "Helpful",
  more: (name) => `More for the comment by ${name}`,
  copyLink: "Copy the link",
  linkCopied: "The link is copied.",
  edit: "Edit",
  editLabel: "Edit your comment",
  save: "Save",
  delete: "Delete",
  hide: "Hide for me",
  report: "Report",
  edited: "Edited",
  waiting: "Waiting for approval. Only you can see it.",
  removed: "This comment was removed.",
  hidden: "You no longer see this comment.",
  unhide: "Show it",
  reported: "Reported. The team will look at it.",
  readAll: "Read all",
  readLess: "Show less",
  order: "Order",
  older: "Show older comments",
  olderFailed: "They did not load. Try again.",
  published: "Your comment is published.",
  sentWaiting: "Your comment waits for approval.",
  changed: "Your comment is changed.",
  reportTitle: "Report this comment",
  reportQuestion: "What is wrong with it?",
  unkind: "It hurts somebody",
  private: "It shows something private",
  spam: "It is advertising",
  reportNote: "The writer does not learn who sent the report.",
  reportSend: "Send the report",
  cancel: "Cancel",
  none: "No comments yet",
};

export const commentId = (id: string) => `comment-${id}`;

/** One comment with what the reader may do with it. */
@Component({
  selector: "article[jsyComment]",
  imports: [JsyAvatar, JsyButton, JsyComposer, JsyIcon, JsyMenuButton, JsyTime],
  host: {
    class: "jsy-comment",
    tabindex: "-1",
    "[id]": "id()",
    "[attr.aria-labelledby]": "readable() ? id() + '-by' : null",
  },
  template: `
    @if (readable()) {
      <jsy-avatar [person]="comment().author" [size]="small() ? 'small' : 'regular'"/>
      <header class="jsy-comment__head">
        <span class="jsy-comment__name" [id]="id() + '-by'">{{ comment().author.name }}</span>
        @if (comment().role; as role) { <span class="jsy-badge jsy-badge--subtle">{{ role }}</span> }
        @if (address(); as href) {
          <a class="jsy-comment__time" [href]="href" (click)="follow($event)"><time [jsyTime]="comment().time"></time></a>
        } @else {
          <time class="jsy-comment__time" [jsyTime]="comment().time"></time>
        }
        @if (comment().edited) { <span>{{ words().edited }}</span> }
      </header>
      @if (commands().length) {
        <jsy-menu-button #more iconOnly class="jsy-comment__more" variant="quiet" [label]="words().more(comment().author.name)"
          [commands]="commands()" (commandRequested)="run($event)"/>
      }
      @if (writing() === "edit") {
        <form jsyComposer #composer cancellable [label]="words().editLabel" [button]="words().save" [text]="comment().text"
          [send]="change" [limit]="limit()" [keepAs]="draft('edit')" (sent)="finish()" (cancelled)="finish()"></form>
      } @else {
        <p class="jsy-comment__text jsy-text-lines" [class.jsy-clip]="clipped()" [class.jsy-clip--lines]="clipped()"
          [style.--jsy-lines]="clipped() ? 4 : null">{{ comment().text }}</p>
      }
      @if (comment().state === "waiting") {
        <p class="jsy-status jsy-status--waiting">{{ words().waiting }}</p>
      }
      <div class="jsy-comment__actions">
        @if (long() && writing() !== "edit") {
          <button jsyButton type="button" variant="quiet" [attr.aria-expanded]="!clipped()"
            (click)="whole.set(!whole())">{{ clipped() ? words().readAll : words().readLess }}</button>
        }
        @if (can().has("helpful")) {
          <button jsyButton type="button" variant="quiet" [attr.aria-pressed]="!!comment().foundHelpful"
            (click)="helpfulChange.emit(!comment().foundHelpful)"><svg [jsyIcon]="icons.up"></svg> {{ words().helpful }} <span>{{ comment().helpful ?? 0 }}</span></button>
        }
        @if (can().has("reply") && send()) {
          <button #replying jsyButton type="button" variant="quiet" [attr.aria-describedby]="id() + '-by'"
            (click)="write('reply')">{{ words().reply }}</button>
        }
      </div>
      @if (comment().reported) {
        <p class="jsy-status jsy-status--positive">{{ words().reported }}</p>
      }
      @if (writing() === "reply") {
        <form jsyComposer #composer cancellable [label]="words().replyTo(comment().author.name)" [placeholder]="words().replyTo(comment().author.name)"
          [button]="words().reply" [send]="answer" [limit]="limit()" [keepAs]="draft('reply')"
          (sent)="finish()" (cancelled)="finish()"></form>
      }
    } @else {
      <span class="jsy-avatar jsy-avatar--more" aria-hidden="true"><svg [jsyIcon]="comment().state === 'hidden' ? icons.hide : icons.remove"></svg></span>
      <p class="jsy-comment__head">
        @if (comment().state === "hidden") {
          {{ words().hidden }} <button #unhide jsyButton type="button" variant="quiet" (click)="hide(false)">{{ words().unhide }}</button>
        } @else {
          {{ comment().note ?? words().removed }}
        }
      </p>
    }
    <output class="jsy-sr-only">{{ spoken() }}</output>
  `,
})
export class JsyComment {
  readonly comment = input.required<JsyCommentData>({ alias: "jsyComment" });
  /** For a reply. */
  readonly small = input(false, { transform: booleanAttribute });
  /** Without it nobody can reply or edit. */
  readonly send = input<JsyCommentSend | null>(null);
  /** Only these actions, for every comment. */
  readonly actions = input<readonly JsyCommentAction[] | null>(null);
  /** The address of a comment by its ID. */
  readonly href = input<((id: string) => string) | null>(null);
  readonly limit = input<number | null>(null);
  readonly keepAs = input<string | null>(null);
  readonly labels = input<Partial<JsyCommentLabels>>({});
  readonly helpfulChange = output<boolean>();
  readonly hiddenChange = output<boolean>();
  readonly deleteRequested = output<void>();
  readonly reportRequested = output<void>();
  /** The answer is on the server. */
  readonly answered = output<unknown>();

  protected readonly icons = {
    up: arrowUpIcon as JsyIconData,
    hide: eyeOffIcon as JsyIconData,
    remove: deleteIcon as JsyIconData,
  };
  protected readonly words = injectLabels("comments", COMMENT_WORDS, this.labels);
  protected readonly id = computed(() => commentId(this.comment().id));
  protected readonly readable = computed(
    () => !["removed", "hidden"].includes(this.comment().state ?? ""),
  );
  protected readonly can = computed(() => commentActions(this.comment(), this.actions()));
  protected readonly address = computed(() => this.href()?.(this.comment().id) ?? null);
  protected readonly commands = computed<readonly JsyCommand[]>(() => {
    const can = this.can();
    const words = this.words();
    const all: readonly (JsyCommand | false)[] = [
      !!this.address() && { id: "link", label: words.copyLink, icon: copyIcon },
      can.has("edit") && !!this.send() && { id: "edit", label: words.edit, icon: editIcon },
      can.has("delete") && {
        id: "delete",
        label: words.delete,
        icon: deleteIcon,
        negative: true,
      },
      can.has("hide") && { id: "hide", label: words.hide, icon: eyeOffIcon },
      can.has("report") &&
        !this.comment().reported && { id: "report", label: words.report, icon: warningIcon },
    ];
    return all.filter((command) => !!command);
  });
  protected readonly whole = signal(false);
  protected readonly long = computed(() => isLong(this.comment().text));
  protected readonly clipped = computed(() => this.long() && !this.whole());
  protected readonly writing = signal<"reply" | "edit" | null>(null);
  protected readonly spoken = signal("");
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly follow = injectLinkFollower();
  private readonly composer = viewChild<JsyComposer>("composer");
  private readonly more = viewChild("more", { read: ElementRef<HTMLElement> });
  private readonly replying = viewChild<ElementRef<HTMLElement>>("replying");
  private readonly unhide = viewChild<ElementRef<HTMLElement>>("unhide");
  /** Where focus goes when the pressed control has left. */
  private next: "composer" | "reply" | "more" | "unhide" | null = null;

  constructor() {
    afterRenderEffect(() => {
      this.writing();
      const places = {
        composer: this.composer(),
        reply: this.replying()?.nativeElement,
        more: this.more()?.nativeElement.querySelector("button"),
        unhide: this.unhide()?.nativeElement,
      };
      // The host decides when the comment changes, so the place may come later.
      const place = this.next && places[this.next];
      if (!place) return;
      this.next = null;
      const { activeElement, body } = this.host.ownerDocument;
      if (activeElement === body || this.host.contains(activeElement)) place.focus();
    });
  }

  /** Bring the comment into view and name it to a screen reader. */
  focus(options?: FocusOptions) {
    untracked(() => this.host.focus(options));
  }

  protected readonly answer = async (text: string) => {
    const result = await this.send()?.({ kind: "reply", text, id: this.comment().id });
    this.answered.emit(result);
  };

  protected readonly change = async (text: string) => {
    await this.send()?.({ kind: "edit", text, id: this.comment().id });
    this.spoken.set(this.words().changed);
  };

  protected draft(kind: "reply" | "edit") {
    const name = this.keepAs();
    return name && `${name}-${kind}-${this.comment().id}`;
  }

  protected write(kind: "reply" | "edit") {
    this.spoken.set("");
    if (this.writing() === kind) return this.composer()?.focus();
    this.next = "composer";
    this.writing.set(kind);
  }

  protected finish() {
    this.next = this.writing() === "edit" ? "more" : "reply";
    this.writing.set(null);
  }

  protected hide(hidden: boolean) {
    this.next = hidden ? "unhide" : "more";
    this.hiddenChange.emit(hidden);
  }

  protected run(command: string) {
    if (command === "link") void this.copyLink();
    else if (command === "edit") this.write("edit");
    else if (command === "delete") this.deleteRequested.emit();
    else if (command === "hide") this.hide(true);
    else this.reportRequested.emit();
  }

  private async copyLink() {
    const link = this.host.querySelector<HTMLAnchorElement>("a.jsy-comment__time");
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.href);
      this.spoken.set(this.words().linkCopied);
    } catch {
      // The time is the same link. From there the browser can copy it.
      link.focus();
    }
  }
}
