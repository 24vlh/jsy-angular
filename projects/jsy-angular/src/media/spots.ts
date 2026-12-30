import {
  afterRenderEffect,
  booleanAttribute,
  contentChildren,
  Directive,
  ElementRef,
  inject,
  input,
  numberAttribute,
  signal,
} from "@angular/core";
import { type JsyPlace, type JsySpotLook, spotShifts } from "./spot-state";

/**
 * One place on a picture. Use a link or a button with a name for something to press and a span for
 * a mark. A number without a place is about the whole picture.
 */
@Directive({
  selector: "[jsySpot]",
  host: {
    class: "jsy-spot",
    "[class.jsy-spot--number]": "look() === 'number'",
    "[class.jsy-spot--area]": "look() === 'area'",
    "[class.jsy-spot--change]": "look() === 'change'",
    "[class.jsy-spot--next]": "look() === 'next'",
    "[attr.data-jsy-tone]": "settled() ? 'positive' : null",
    "[style.--jsy-spot-x]": "place()?.x",
    "[style.--jsy-spot-y]": "place()?.y",
    "[style.--jsy-spot-width]": "place()?.width",
    "[style.--jsy-spot-height]": "place()?.height",
    "[style.--jsy-spot-shift]": "shift() || null",
  },
})
export class JsySpot {
  readonly place = input.required<JsyPlace | null>({ alias: "jsySpot" });
  readonly look = input<JsySpotLook | null>(null);
  /** A hollow number, for something that is done. Say it in the name too. */
  readonly settled = input(false, { transform: booleanAttribute });
  /** @internal */
  readonly shift = signal(0);
  /** @internal */
  readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
}

/** A picture with places on it. Each place stays where it belongs at every size. */
@Directive({
  selector: "[jsySpots]",
  host: {
    class: "jsy-spots__picture",
    "[style.--jsy-picture-width]": "width()",
    "[style.--jsy-picture-height]": "height()",
  },
})
export class JsySpots {
  /** The size of the picture file in pixels. */
  readonly width = input.required({ transform: numberAttribute });
  readonly height = input.required({ transform: numberAttribute });

  private readonly spots = contentChildren(JsySpot, { descendants: true });
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly size = signal({ width: 0, height: 0 }, { equal: () => false });

  constructor() {
    afterRenderEffect((cleanup) => {
      const observer = new ResizeObserver(() =>
        this.size.set({ width: this.host.clientWidth, height: this.host.clientHeight }),
      );
      observer.observe(this.host);
      cleanup(() => observer.disconnect());
    });
    afterRenderEffect(() => {
      const size = this.size();
      const numbers = this.spots().flatMap((spot) => {
        const place = spot.look() === "number" ? spot.place() : null;
        return place ? [{ spot, place }] : [];
      });
      const shifts = spotShifts(
        numbers.map(({ spot: { element }, place }) => ({
          x: place.x,
          y: place.y,
          width: element.offsetWidth,
          height: element.offsetHeight,
        })),
        size,
      );
      numbers.forEach(({ spot }, index) => {
        spot.shift.set(shifts[index]);
      });
    });
  }
}
