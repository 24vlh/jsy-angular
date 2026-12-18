import core from "@24vlh/jsy-css/icons/core.json" with { type: "json" };
import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  Injector,
  inject,
  input,
  output,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyIcon, type JsyIconData } from "../icon";
import {
  bookmarkIndex,
  bookmarkScope,
  type JsyBookmark,
  type JsyBookmarkCollection,
  type JsyBookmarkScope,
  type JsyResumeRequest,
  type JsySaveRequest,
  saveRequest,
} from "./bookmark-state";

export interface JsyBookmarkLabels {
  readonly heading: string;
  readonly empty: string;
  readonly remove: string;
}

export interface JsyPlaybackHistory {
  readonly enabled: boolean;
  readonly items: readonly JsyBookmark[];
  readonly heading: string;
  readonly empty: string;
  readonly remember: string;
  readonly clear: string;
}

export interface JsyHistoryRequest extends JsyBookmarkScope {
  readonly enabled: boolean;
}

interface Group {
  readonly source: JsyResumeRequest["source"];
  readonly heading: string;
  readonly empty: string;
  readonly items: readonly JsyBookmark[];
}

@Component({
  selector: "jsy-bookmarks",
  imports: [JsyIcon, JsyButton],
  host: { class: "jsy-stack" },
  template: `
    @for (group of groups(); track group.source) {
      <section class="jsy-stack" [attr.data-list]="group.source" [attr.aria-label]="group.heading">
        <strong tabindex="-1">{{ group.heading }}</strong>
        @if (group.source === "history") {
          @if (history(); as recent) {
            <label class="jsy-choice">
              <input #permission class="jsy-checkbox" type="checkbox" [checked]="recent.enabled"
                (change)="remember(permission)">
              {{ recent.remember }}
            </label>
          }
        }
        @if (group.items.length) {
          <ul class="jsy-collection" [attr.aria-label]="group.heading">
            @for (item of group.items; track item.id; let i = $index) {
              <li class="jsy-collection__row" (focusout)="restore($event,group.source,i)">
                <div class="jsy-collection__item">
                  @if (item.unavailable) {
                    <span>{{ item.label }} · {{ item.unavailable }}</span>
                  } @else if (item.href) {
                    <a class="jsy-link" [href]="item.href">{{ item.label }}</a>
                  } @else {
                    <button jsyButton type="button" (click)="resume(item,group.source)">{{ item.label }}</button>
                  }
                </div>
                @if (group.source === "saved") {
                  @let removeLabel = labels().remove + ' · ' + item.label;
                  <button type="button" jsyButton variant="quiet" class="jsy-button--icon"
                    [attr.aria-label]="removeLabel" [title]="removeLabel"
                    [attr.aria-disabled]="removing() !== null ? true : null"
                    [busy]="removing() === item.id" (click)="remove(item)">
                    <svg [jsyIcon]="deleteIcon" context="website"></svg>
                  </button>
                }
              </li>
            }
          </ul>
        } @else {
          <span>{{ group.empty }}</span>
        }
        @if (group.source === "history") {
          @if (history(); as recent) {
            <div class="jsy-cluster">
              <button type="button" jsyButton [attr.aria-disabled]="!recent.items.length ? true : null"
                (click)="clear()">{{ recent.clear }}</button>
            </div>
          }
        }
      </section>
    }
  `,
})
export class JsyBookmarks {
  protected readonly deleteIcon: JsyIconData = core.delete;
  readonly collection = input.required<JsyBookmarkCollection>();
  readonly labels = input.required<JsyBookmarkLabels>();
  readonly removing = input<string | null>(null);
  readonly history = input<JsyPlaybackHistory>();
  readonly saveRequested = output<JsySaveRequest>();
  readonly resumeRequested = output<JsyResumeRequest>();
  readonly historyRequested = output<JsyHistoryRequest>();
  readonly clearHistoryRequested = output<JsyBookmarkScope>();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  protected readonly groups = computed<readonly Group[]>(() => {
    const saved = this.collection();
    bookmarkScope(saved);
    bookmarkIndex(saved.items);
    const groups: Group[] = [
      {
        source: "saved",
        heading: this.labels().heading,
        empty: this.labels().empty,
        items: saved.items,
      },
    ];
    const history = this.history();
    if (history) {
      bookmarkIndex(history.items);
      groups.push({
        source: "history",
        heading: history.heading,
        empty: history.empty,
        items: history.items,
      });
    }
    return groups;
  });

  protected remove(item: JsyBookmark) {
    if (this.removing() !== null) return;
    this.saveRequested.emit(saveRequest(this.collection(), item, false));
  }
  protected resume(item: JsyBookmark, source: JsyResumeRequest["source"]) {
    if (!item.unavailable)
      this.resumeRequested.emit({ ...bookmarkScope(this.collection()), item: { ...item }, source });
  }
  protected remember(control: HTMLInputElement) {
    this.historyRequested.emit({ ...bookmarkScope(this.collection()), enabled: control.checked });
    // A native checkbox toggles even when the host declines the request.
    afterNextRender(
      {
        write: () => {
          if (control.isConnected) control.checked = !!this.history()?.enabled;
        },
      },
      { injector: this.injector },
    );
  }
  protected clear() {
    if (this.history()?.items.length)
      this.clearHistoryRequested.emit(bookmarkScope(this.collection()));
  }

  protected restore(event: FocusEvent, source: Group["source"], index: number) {
    if (event.relatedTarget) return;
    const origin = event.target as HTMLElement;
    queueMicrotask(() => {
      // Never pull focus back from a control the reader moved to while waiting.
      const doc = this.host.ownerDocument;
      if (origin.isConnected || !this.host.isConnected || doc.activeElement !== doc.body) return;
      const section = this.host.querySelector(`[data-list="${source}"]`);
      const rows = section?.querySelectorAll("li");
      const next = rows?.[index] ?? rows?.[index - 1];
      const target =
        next?.querySelector<HTMLElement>("a,button") ??
        section?.querySelector<HTMLElement>("strong");
      target?.focus();
    });
  }
}
