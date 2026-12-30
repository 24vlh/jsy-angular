import {
  afterNextRender,
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  model,
  signal,
} from "@angular/core";
import { JsySegmented } from "../frame/segmented";
import { uniqueId } from "../ids";
import { injectLabels, type JsyComparedPicturesLabels } from "../labels";
import { type JsyComparedPicture, type JsyCompareForm, movesLine, placeAt } from "./compare-state";
import { JsyPicture } from "./picture";

/**
 * Two pictures of the same thing. Both stand in the same shape, so the same detail is as large in
 * both. The person chooses how to compare them.
 */
@Component({
  selector: "jsy-compared-pictures",
  imports: [JsyPicture, JsySegmented],
  host: {
    class: "jsy-stack jsy-stack--tight",
    role: "group",
    "[attr.aria-label]": "label()",
  },
  template: `
    @if (forms().length > 1) {
      <div><jsy-segmented [label]="words().form" [options]="ways()" [value]="form()" (valueChange)="choose($event)"/></div>
    }
    @switch (form()) {
      @case ("beside") {
        <div class="jsy-grid">
          @for (picture of both(); track $index) {
            <figure class="jsy-figure">
              <jsy-picture [src]="picture.src" [alt]="picture.alt" [width]="width()" [height]="height()" [ratio]="shape()"/>
              <figcaption class="jsy-figure__caption"><strong>{{ picture.label }}</strong></figcaption>
            </figure>
          }
        </div>
      }
      @case ("turn") {
        <div><jsy-segmented [label]="words().which" [options]="names()" [value]="seen()" (valueChange)="seen.set($event ?? '0')"/></div>
        @for (picture of both(); track $index) {
          <jsy-picture [hidden]="seen() !== '' + $index" [src]="picture.src" [alt]="picture.alt" [width]="width()"
            [height]="height()" [ratio]="shape()"/>
        }
      }
      @default {
        <div class="jsy-media" (pointerdown)="press($event)" (pointermove)="drag($event)" (pointerup)="release()"
          (pointercancel)="release()" (click)="tap($event)">
          <svg role="group" display="block" width="100%" [attr.aria-label]="label()" [attr.viewBox]="'0 0 ' + width() + ' ' + height()">
            <clipPath [id]="id"><rect [attr.x]="line()" y="0" [attr.width]="width() - line()" [attr.height]="height()"/></clipPath>
            <g role="img" [attr.aria-label]="first().label + ': ' + first().alt">
              <image width="100%" height="100%" [attr.href]="first().src"/>
            </g>
            <g role="img" [attr.aria-label]="second().label + ': ' + second().alt" [attr.clip-path]="'url(#' + id + ')'">
              <rect width="100%" height="100%" fill="var(--jsy-color-surface-soft)"/>
              <image width="100%" height="100%" [attr.href]="second().src"/>
            </g>
            <g aria-hidden="true" vector-effect="non-scaling-stroke">
              <line [attr.x1]="line()" [attr.x2]="line()" y1="0" [attr.y2]="height()" vector-effect="non-scaling-stroke"
                stroke="var(--jsy-color-on-paper)" stroke-width="6"/>
              <line [attr.x1]="line()" [attr.x2]="line()" y1="0" [attr.y2]="height()" vector-effect="non-scaling-stroke"
                stroke="var(--jsy-color-paper)" stroke-width="2"/>
            </g>
          </svg>
        </div>
        @for (name of missing(); track name) { <p>{{ words().failed(name) }}</p> }
        <div class="jsy-cluster jsy-cluster--between" dir="ltr" aria-hidden="true">
          <strong>{{ first().label }}</strong><strong>{{ second().label }}</strong>
        </div>
        <input type="range" class="jsy-range" dir="ltr" min="0" max="100" [value]="place()" [attr.aria-label]="words().line"
          [attr.aria-valuetext]="words().share(first().label, place())" (input)="slide($event)">
      }
    }
  `,
})
export class JsyComparedPictures {
  readonly first = input.required<JsyComparedPicture>();
  readonly second = input.required<JsyComparedPicture>();
  /** What both show, such as "The pier before and after the storm". */
  readonly label = input.required<string>();
  /** The size of the first picture in pixels. The second one is fitted into the same shape. */
  readonly width = input.required<number>();
  readonly height = input.required<number>();
  readonly form = model<JsyCompareForm>("over");
  /** The forms that people choose from. */
  readonly forms = input<readonly JsyCompareForm[]>(["over", "beside", "turn"]);
  /** How much of the first picture shows, in percent. */
  readonly place = model(50);
  readonly labels = input<Partial<JsyComparedPicturesLabels>>({});

  protected readonly words = injectLabels(
    "comparedPictures",
    {
      form: "How to compare",
      over: "One over the other",
      beside: "Beside each other",
      turn: "In turn",
      which: "Picture",
      line: "Move the line between the pictures",
      share: (name: string, percent: number) => `${percent} percent ${name}`,
      failed: (name: string) => `The picture “${name}” did not load.`,
    },
    this.labels,
  );
  protected readonly id = uniqueId("compared");
  protected readonly both = computed(() => [this.first(), this.second()]);
  protected readonly shape = computed(() => `${this.width()} / ${this.height()}`);
  protected readonly line = computed(() => (this.width() * this.place()) / 100);
  protected readonly ways = computed(() =>
    this.forms().map((value) => ({ value, label: this.words()[value] })),
  );
  protected readonly names = computed(() =>
    this.both().map(({ label }, index) => ({ value: `${index}`, label })),
  );
  protected readonly seen = signal("0");
  protected readonly missing = signal<readonly string[]>([]);
  /** Where a finger came down, and whether it moves the line. */
  private touch: { x: number; y: number; moves: boolean | null } | null = null;
  private dragging = false;

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyed = inject(DestroyRef);
    // A picture inside a drawing tells nobody that it failed before the application started.
    afterRenderEffect((onCleanup) => {
      const pictures = this.form() === "over" ? this.both() : [];
      this.missing.set([]);
      const probes = pictures.map(({ src, label }) => {
        const image = new Image();
        image.onerror = () => this.missing.update((all) => [...all, label]);
        image.src = src;
        return image;
      });
      onCleanup(() => {
        for (const image of probes) image.onerror = null;
      });
    });
    afterNextRender(() => {
      // The page scrolls with a finger that moves up or down. Only a script that may refuse the
      // scrolling can keep the other direction for the line.
      const start = (event: TouchEvent) => {
        const [finger] = event.touches;
        const on = event.touches.length === 1 && (event.target as Element).closest("svg");
        this.touch = on ? { x: finger.clientX, y: finger.clientY, moves: null } : null;
      };
      const move = (event: TouchEvent) => {
        const { touch } = this;
        if (!touch) return;
        const [finger] = event.touches;
        touch.moves ??= movesLine(finger.clientX - touch.x, finger.clientY - touch.y);
        if (!touch.moves) return;
        event.preventDefault();
        this.put(finger.clientX, event.target as Element);
      };
      host.addEventListener("touchstart", start, { passive: true });
      host.addEventListener("touchmove", move, { passive: false });
      destroyed.onDestroy(() => {
        host.removeEventListener("touchstart", start);
        host.removeEventListener("touchmove", move);
      });
    });
  }

  protected choose(form: string | null) {
    if (form) this.form.set(form as JsyCompareForm);
  }

  protected slide(event: Event) {
    this.place.set((event.target as HTMLInputElement).valueAsNumber);
  }

  protected press(event: PointerEvent) {
    if (event.pointerType === "touch" || event.button !== 0) return;
    // Otherwise the browser begins to drag the picture away.
    event.preventDefault();
    this.dragging = true;
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
    this.put(event.clientX, event.currentTarget as Element);
  }

  protected drag(event: PointerEvent) {
    if (!this.dragging) return;
    const picture = event.currentTarget as Element;
    if (event.buttons) {
      this.put(event.clientX, picture);
      return;
    }
    // The button came up where the page could not hear it.
    this.release();
    if (picture.hasPointerCapture(event.pointerId)) picture.releasePointerCapture(event.pointerId);
  }

  protected release() {
    this.dragging = false;
  }

  /** A finger that came down and went up without moving. */
  protected tap(event: MouseEvent) {
    this.put(event.clientX, event.currentTarget as Element);
  }

  private put(x: number, on: Element) {
    const picture = on.closest(".jsy-media")?.querySelector("svg");
    if (picture) this.place.set(placeAt(x, picture.getBoundingClientRect()));
  }
}
