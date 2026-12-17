import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  type ElementRef,
  effect,
  Injector,
  inject,
  input,
  output,
  signal,
  viewChild,
  viewChildren,
} from "@angular/core";
import { JsyButton } from "../button";
import { clock } from "./player-state";
import {
  currentChapter,
  type JsyProgrammeEntry,
  type JsyProgrammeSelection,
  type JsyQueueEdge,
  type JsyQueueLabels,
  type JsyQueueRequest,
  programmeIndex,
  sameQueue,
} from "./queue-state";

@Component({
  selector: "jsy-programme-queue",
  imports: [JsyButton],
  host: { class: "jsy-playlist__queue", role: "navigation", "[attr.aria-label]": "labels().title" },
  template: `
   @let words = labels();
   @let pages = words.paging;
   @let selected = current();
   @let busy = pending();
   <div class="jsy-playlist__controls">
     <h3 class="jsy-playlist__heading">{{words.title}}</h3>
     @if (selected) {
       <button jsyButton variant="quiet" type="button" (click)="findCurrent()">{{words.findCurrent}}</button>
     }
   </div>
   @if (selected) {
     <span class="jsy-playlist__position" role="status">
       <bdi>{{words.position(index()+1,entries().length)}}</bdi> · <bdi>{{selected.title}}</bdi>
     </span>
     @if (selected.chapters?.length) {
       <h4 class="jsy-playlist__heading">{{words.chapters}}</h4>
       <ol class="jsy-playlist__list" [attr.aria-label]="words.chapters">
         @for (cue of selected.chapters; track cue.seconds) {
           <li>
             <a #chapter class="jsy-link" [href]="cue.href"
               [attr.aria-current]="$index === chapterIndex() ? 'time' : null"
               (click)="select($event,selected.id,cue.seconds,cue.href)">
               <time dir="ltr" [attr.datetime]="'PT'+cue.seconds+'S'">{{clock(cue.seconds)}}</time> · @if ($index === chapterIndex()) { <strong>{{cue.title}}</strong> } @else { {{cue.title}} }
             </a>
           </li>
         }
       </ol>
     }
   }
   @if (pages && previousCursor()) {
     <button #earlier type="button" jsyButton [attr.aria-disabled]="busy ? 'true' : null"
       (click)="extend('before',earlier)">
       {{failure() === 'before' ? pages.retryEarlier : pages.earlier}}
     </button>
     @if (busy?.edge === 'before') {
       <span role="status">{{pages.loading}}</span>
       <button #stop jsyButton type="button" variant="quiet" (click)="cancel()">{{pages.cancel}}</button>
     } @else if (failure() === 'before') {
       <span role="status">{{pages.failed}}</span>
     }
   }
   <ol class="jsy-playlist__list" [attr.aria-label]="words.title">
     @for (item of entries(); track item.id) {
       <li>
         <a #episode class="jsy-playlist__entry" [href]="item.href"
           [attr.aria-current]="item.id === selected?.id ? 'true' : null"
           (click)="select($event,item.id,0,item.href)">
           <span class="jsy-playlist__thumb">
             <img #image [src]="item.poster" alt="" loading="lazy"
               (error)="image.hidden = true" (load)="image.hidden = false"/>
             <time class="jsy-playlist__duration" dir="ltr" [attr.datetime]="'PT'+item.duration+'S'">{{clock(item.duration)}}</time>
           </span>
           <span class="jsy-playlist__label">{{item.title}}</span>
         </a>
       </li>
     }
   </ol>
   @if (pages && nextCursor()) {
     <button #later type="button" jsyButton [attr.aria-disabled]="busy ? 'true' : null"
       (click)="extend('after',later)">
       {{failure() === 'after' ? pages.retryLater : pages.later}}
     </button>
     @if (busy?.edge === 'after') {
       <span role="status">{{pages.loading}}</span>
       <button #stop jsyButton type="button" variant="quiet" (click)="cancel()">{{pages.cancel}}</button>
     } @else if (failure() === 'after') {
       <span role="status">{{pages.failed}}</span>
     }
   }
 `,
})
export class JsyProgrammeQueue {
  readonly programmeId = input.required<string>();
  readonly windowId = input.required<string>();
  readonly entries = input.required<readonly JsyProgrammeEntry[]>();
  readonly activeId = input.required<string | null>();
  readonly seconds = input<number | null>(null);
  readonly labels = input.required<JsyQueueLabels>();
  readonly previousCursor = input<string | null>(null);
  readonly nextCursor = input<string | null>(null);
  readonly selectionRequested = output<JsyProgrammeSelection>();
  readonly extendRequested = output<JsyQueueRequest>();

  protected readonly clock = clock;
  private readonly injector = inject(Injector);
  private readonly stop = viewChild<ElementRef<HTMLButtonElement>>("stop");
  private readonly episodes = viewChildren<ElementRef<HTMLAnchorElement>>("episode");
  private readonly chapters = viewChildren<ElementRef<HTMLAnchorElement>>("chapter");
  private readonly indices = computed(() => programmeIndex(this.entries()));
  protected readonly index = computed(() => this.indices().get(this.activeId() ?? "") ?? -1);
  readonly current = computed<JsyProgrammeEntry | null>(() => this.entries()[this.index()] ?? null);
  readonly chapterIndex = computed(() =>
    currentChapter(this.current()?.chapters ?? [], this.seconds()),
  );
  private readonly attempt = signal<JsyQueueRequest | null>(null);
  readonly pending = this.attempt.asReadonly();
  private readonly rejected = signal<JsyQueueRequest | null>(null);
  protected readonly failure = computed(() => {
    const request = this.rejected();
    return request && this.matches(request) ? request.edge : null;
  });
  private controller: AbortController | null = null;
  private trigger: HTMLButtonElement | null = null;

  constructor() {
    effect(() => {
      if ((this.previousCursor() || this.nextCursor()) && !this.labels().paging)
        throw new Error("Supply paging labels when the queue has cursors.");
      const request = this.pending();
      if (request && !this.matches(request)) this.abort();
      const failed = this.rejected();
      if (failed && !this.matches(failed)) this.rejected.set(null);
    });
    inject(DestroyRef).onDestroy(() => this.abort());
  }

  findCurrent() {
    const target = this.chapters()[this.chapterIndex()] ?? this.episodes()[this.index()];
    target?.nativeElement.focus();
  }

  protected select(event: MouseEvent, id: string, seconds: number, href: string) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    this.selectionRequested.emit({ id, seconds, href });
  }

  private cursor(edge: JsyQueueEdge) {
    return edge === "before" ? this.previousCursor() : this.nextCursor();
  }

  private matches(request: JsyQueueRequest) {
    return sameQueue(request, this.programmeId(), this.windowId(), this.cursor(request.edge));
  }

  protected extend(edge: JsyQueueEdge, trigger: HTMLButtonElement) {
    const cursor = this.cursor(edge);
    if (!cursor || this.pending()) return;
    this.trigger = trigger;
    this.rejected.set(null);
    this.controller = new AbortController();
    const request: JsyQueueRequest = {
      edge,
      cursor,
      programmeId: this.programmeId(),
      windowId: this.windowId(),
      signal: this.controller.signal,
      finish: (outcome) => {
        if (this.pending() !== request || !this.matches(request)) return false;
        this.attempt.set(null);
        this.controller = null;
        this.trigger = null;
        const cancelling = this.stop()?.nativeElement.matches(":focus");
        if (outcome === "failed") {
          this.rejected.set(request);
          if (cancelling) trigger.focus();
        } else if (trigger.matches(":focus") || cancelling) {
          afterNextRender(
            () => {
              if (
                request.programmeId !== this.programmeId() ||
                request.windowId !== this.windowId()
              )
                return;
              const items = this.episodes();
              const target = edge === "before" ? items[0] : items.at(-1);
              target?.nativeElement.focus();
            },
            { injector: this.injector },
          );
        }
        return true;
      },
    };
    this.attempt.set(request);
    this.extendRequested.emit(request);
  }

  cancel() {
    this.trigger?.focus();
    this.abort();
  }

  private abort() {
    const controller = this.controller;
    this.controller = null;
    this.trigger = null;
    this.attempt.set(null);
    controller?.abort();
  }
}
