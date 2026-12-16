import {
  afterRenderEffect,
  Component,
  computed,
  Directive,
  ElementRef,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChildren,
} from "@angular/core";
import { JsyButton } from "./button";

export interface JsyAnnouncement {
  readonly id: string;
  readonly title: string;
  readonly message?: string;
  readonly tone?: "info" | "success" | "warning" | "error";
  readonly urgency?: "polite" | "assertive";
  readonly actionLabel?: string;
  readonly dismissLabel?: string;
  /** Visible milliseconds before requesting dismissal. Omit for a persistent notice. */
  readonly duration?: number;
}

// Each tracked notice keeps its own remaining time, even when the list is reordered.
@Directive({ selector: "[jsyExpiry]" })
class NoticeExpiry {
  readonly jsyExpiry = input<number>();
  readonly paused = input.required<boolean>();
  readonly expired = output<void>();
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly visible = signal(false);
  private duration?: number;
  private remaining = 0;
  private sent = false;

  constructor() {
    afterRenderEffect((cleanup) => {
      const duration = this.jsyExpiry();
      this.visible.set(false);
      if (!duration || duration <= 0 || !Number.isFinite(duration)) return;
      const observer = new IntersectionObserver(
        ([entry]) => {
          this.visible.set(entry.intersectionRatio >= 0.75);
        },
        { threshold: 0.75 },
      );
      observer.observe(this.element);
      cleanup(() => observer.disconnect());
    });

    afterRenderEffect((cleanup) => {
      const duration = this.jsyExpiry();
      if (this.duration !== duration) {
        this.duration = duration;
        this.remaining = duration ?? 0;
        this.sent = false;
      }
      if (!duration || !this.visible() || this.paused() || this.sent) return;
      const start = performance.now();
      const timer = setTimeout(() => {
        this.sent = true;
        this.expired.emit();
      }, this.remaining);
      cleanup(() => {
        clearTimeout(timer);
        this.remaining = Math.max(0, this.remaining - (performance.now() - start));
      });
    });
  }
}

/** Announce new identities together. The host decides whether to remove a result. */
@Component({
  selector: "jsy-announcements",
  imports: [JsyButton, NoticeExpiry],
  host: {
    class: "jsy-toast-region",
    role: "region",
    "[attr.aria-label]": "label()",
    "(mouseenter)": "hover.set(true)",
    "(mouseleave)": "hover.set(false)",
    "(focusin)": "inside.set(true)",
    "(focusout)": "leave($event)",
    "(window:focus)": "visibility()",
    "(window:blur)": "inactive.set(true)",
    "(document:visibilitychange)": "visibility()",
  },
  template: `
    <div class="jsy-toast-region__stack">
      @for (entry of notices(); track entry.id; let i = $index) {
        <div class="jsy-notice" #notice
          [class.jsy-notice--success]="entry.tone === 'success'"
          [class.jsy-notice--warning]="entry.tone === 'warning'"
          [class.jsy-notice--error]="entry.tone === 'error'"
          [jsyExpiry]="entry.duration" [paused]="stopped()"
          (expired)="dismissRequested.emit(entry.id)" (focusin)="remember(notice, i)">
          <div class="jsy-notice__content">
            <strong class="jsy-notice__title">{{ entry.title }}</strong>
            @if (entry.message) { <p class="jsy-notice__message">{{ entry.message }}</p> }
            @if (entry.actionLabel || entry.dismissLabel) {
              <div class="jsy-notice__actions">
                @if (entry.actionLabel) {
                  <button jsyButton type="button" (click)="actionRequested.emit(entry.id)">{{ entry.actionLabel }}</button>
                }
                @if (entry.dismissLabel) {
                  <button jsyButton type="button" variant="quiet" data-dismiss
                    (click)="dismissRequested.emit(entry.id)">{{ entry.dismissLabel }}<span class="jsy-sr-only"> {{ entry.title }}</span></button>
                }
              </div>
            }
          </div>
        </div>
      }
    </div>
    <span class="jsy-sr-only" role="status" aria-atomic="true">
      @for (entry of arrivals(); track entry.id) {
        @if (entry.urgency !== "assertive") { <span>{{ entry.title }}. {{ entry.message }} </span> }
      }
    </span>
    <span class="jsy-sr-only" role="alert" aria-atomic="true">
      @for (entry of arrivals(); track entry.id) {
        @if (entry.urgency === "assertive") { <span>{{ entry.title }}. {{ entry.message }} </span> }
      }
    </span>
  `,
})
export class JsyAnnouncements {
  readonly entries = input.required<readonly JsyAnnouncement[]>();
  readonly label = input.required<string>();
  readonly returnTarget = input.required<HTMLElement>();
  readonly paused = input(false);
  readonly dismissRequested = output<string>();
  readonly actionRequested = output<string>();

  protected readonly notices = computed(() => [
    ...new Map(this.entries().map((item) => [item.id, item])).values(),
  ]);
  protected readonly arrivals = linkedSignal<
    readonly JsyAnnouncement[],
    readonly JsyAnnouncement[]
  >({
    source: this.notices,
    computation: (entries, previous) => {
      // Existing results are already readable when the region first mounts.
      if (!previous) return [];
      const known = new Set(previous.source.map((entry) => entry.id));
      return entries.filter((entry) => !known.has(entry.id));
    },
  });
  protected readonly hover = signal(false);
  protected readonly inside = signal(false);
  protected readonly inactive = signal(false);
  protected readonly stopped = computed(
    () => this.paused() || this.hover() || this.inside() || this.inactive(),
  );
  private readonly elements = viewChildren<ElementRef<HTMLElement>>("notice");
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private focused?: { node: HTMLElement; index: number };

  constructor() {
    afterRenderEffect(() => {
      const elements = this.elements().map((ref) => ref.nativeElement);
      this.visibility();
      const previous = this.focused;
      if (!previous) return;
      const index = elements.indexOf(previous.node);
      if (index >= 0) {
        previous.index = index;
        return;
      }
      this.focused = undefined;
      this.inside.set(false);
      const doc = this.host.ownerDocument;
      if (doc.activeElement !== doc.body) return;
      // Try the next dismiss control, then a previous one or the caller's fallback.
      const adjacent = [
        ...elements.slice(previous.index),
        ...elements.slice(0, previous.index).reverse(),
      ];
      for (const element of adjacent) {
        const target =
          element.querySelector<HTMLElement>("[data-dismiss]") ?? element.querySelector("button");
        if (target) {
          target.focus();
          return;
        }
      }
      this.returnTarget().focus();
    });
  }

  protected visibility() {
    const doc = this.host.ownerDocument;
    this.inactive.set(doc.hidden || !doc.hasFocus());
  }

  protected remember(node: HTMLElement, index: number) {
    this.focused = { node, index };
  }

  protected leave(event: FocusEvent) {
    if (this.host.contains(event.relatedTarget as Node | null)) return;
    this.inside.set(false);
    if (event.relatedTarget) {
      this.focused = undefined;
    } else {
      // Removing a focused button and clicking blank space both produce a null
      // destination. Keep the removal fallback only for a detached notice.
      const last = this.focused;
      queueMicrotask(() => {
        if (last?.node.isConnected && this.focused === last) this.focused = undefined;
      });
    }
  }
}
