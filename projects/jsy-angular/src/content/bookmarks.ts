import { deleteIcon } from "@24vlh/jsy-css/icons/core.js";
import {
  afterNextRender,
  Component,
  computed,
  Injector,
  inject,
  input,
  output,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyIcon, type JsyIconData } from "../icon";
import { keepFocus } from "../keep-focus";
import { injectLabels, type JsyBookmarkLabels } from "../labels";
import { injectLinkFollower } from "../links";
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

export interface JsyPlaybackHistory {
  readonly enabled: boolean;
  readonly items: readonly JsyBookmark[];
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
              {{ words().remember }}
            </label>
          }
        }
        @if (group.items.length) {
          <ul class="jsy-collection" [attr.aria-label]="group.heading">
            @for (item of group.items; track item.id; let i = $index) {
              <li class="jsy-collection__row" [attr.data-from]="group.source" [attr.data-place]="i">
                <div class="jsy-collection__item">
                  @if (item.unavailable) {
                    <span>{{ item.label }} · {{ item.unavailable }}</span>
                  } @else if (item.href) {
                    <a class="jsy-link" [href]="item.href" (click)="follow($event)">{{ item.label }}</a>
                  } @else {
                    <button jsyButton type="button" (click)="resume(item,group.source)">{{ item.label }}</button>
                  }
                </div>
                @if (group.source === "saved") {
                  @let removeLabel = words().remove + ' · ' + item.label;
                  <button type="button" jsyButton variant="quiet" class="jsy-button--icon"
                    [attr.aria-label]="removeLabel" [title]="removeLabel"
                    [softDisabled]="removing() !== null" [busy]="removing() === item.id" (click)="remove(item)">
                    <svg [jsyIcon]="deleteIcon"></svg>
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
              <button type="button" jsyButton [softDisabled]="!recent.items.length"
                (click)="clearHistoryRequested.emit(scope())">{{ words().clear }}</button>
            </div>
          }
        }
      </section>
    }
  `,
})
export class JsyBookmarks {
  protected readonly deleteIcon: JsyIconData = deleteIcon;
  readonly collection = input.required<JsyBookmarkCollection>();
  readonly labels = input<Partial<JsyBookmarkLabels>>({});
  protected readonly words = injectLabels(
    "bookmarks",
    {
      heading: "Saved items",
      empty: "Nothing saved yet",
      remove: "Remove",
      history: "Continue watching",
      historyEmpty: "Nothing watched yet",
      remember: "Remember where I stopped",
      clear: "Clear the list",
    },
    this.labels,
  );
  readonly removing = input<string | null>(null);
  readonly history = input<JsyPlaybackHistory>();
  readonly saveRequested = output<JsySaveRequest>();
  readonly resumeRequested = output<JsyResumeRequest>();
  readonly historyRequested = output<JsyHistoryRequest>();
  readonly clearHistoryRequested = output<JsyBookmarkScope>();
  private readonly injector = inject(Injector);
  protected readonly follow = injectLinkFollower();
  protected readonly scope = computed(() => bookmarkScope(this.collection()));
  protected readonly groups = computed<readonly Group[]>(() => {
    const words = this.words();
    const history = this.history();
    const saved: Group = {
      source: "saved",
      heading: words.heading,
      empty: words.empty,
      items: [...bookmarkIndex(this.collection().items).values()],
    };
    if (!history) return [saved];
    return [
      saved,
      {
        source: "history",
        heading: words.history,
        empty: words.historyEmpty,
        items: [...bookmarkIndex(history.items).values()],
      },
    ];
  });

  constructor() {
    // A removed entry leaves the focus to the one that has its place now.
    keepFocus(this.groups, (host, _, gone) => {
      const { from, place } = gone.closest<HTMLElement>("li")?.dataset ?? {};
      const section = host.querySelector(`[data-list="${from}"]`);
      const rows = section?.querySelectorAll("li");
      const next = rows?.[Number(place)] ?? rows?.[Number(place) - 1];
      return next?.querySelector<HTMLElement>("a,button") ?? section?.querySelector("strong");
    });
  }

  protected remove(item: JsyBookmark) {
    this.saveRequested.emit(saveRequest(this.collection(), item, false));
  }

  protected resume(item: JsyBookmark, source: JsyResumeRequest["source"]) {
    this.resumeRequested.emit({ ...this.scope(), item: { ...item }, source });
  }

  protected remember(control: HTMLInputElement) {
    this.historyRequested.emit({ ...this.scope(), enabled: control.checked });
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
}
