import {
  afterNextRender,
  computed,
  DestroyRef,
  ElementRef,
  InjectionToken,
  inject,
  type Provider,
  type Signal,
  signal,
} from "@angular/core";

/** Room for a menu beside the page. JSY CSS changes its frame at the same width. */
export const BESIDE = 44;
const FIRST = new InjectionToken<number>("JSY first room", {
  providedIn: "root",
  factory: () => 64,
});

export interface JsyRoom {
  /** The width in the text size of the person. Larger text leaves less. */
  readonly width: Signal<number>;
  /** True from this width on, for example 44 for a menu beside the page. */
  atLeast(width: number): Signal<boolean>;
}

/**
 * The room to expect until a browser has measured it, for example on a server that knows from the
 * request that it answers a phone. Without it a page begins in its wide form.
 */
export function provideJsyFirstRoom(width: () => number): Provider {
  return { provide: FIRST, useFactory: width };
}

/** An element that flows with the text or has no box of its own has no width. Its place has one. */
function boxOf(element: HTMLElement) {
  let place = element;
  while (place.parentElement && /^(inline|contents)$/.test(getComputedStyle(place).display))
    place = place.parentElement;
  return place;
}

/**
 * How much room a component has. The look follows by itself, because JSY CSS asks its container.
 * Ask here only when a page consists of other parts with less room. `around` names the element that
 * counts, such as ".jsy-shell". Without it the place of the component does.
 */
export function injectRoom(around?: () => string | null): JsyRoom {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  const destroyed = inject(DestroyRef);
  const width = signal(inject(FIRST));

  afterNextRender(() => {
    const wanted = around?.();
    const place = (wanted ? host.closest<HTMLElement>(wanted) : null) ?? boxOf(host);
    const inside = getComputedStyle(place);
    let size =
      place.clientWidth -
      Number.parseFloat(inside.paddingInlineStart) -
      Number.parseFloat(inside.paddingInlineEnd);
    const count = () => {
      const room = size / Number.parseFloat(inside.fontSize);
      // What nobody can see now, such as a closed part of a page, keeps its form.
      if (room > 0) width.set(Math.round(room * 100) / 100);
    };
    count();
    const sizes = new ResizeObserver(([entry]) => {
      size = entry.contentBoxSize[0].inlineSize;
      count();
    });
    sizes.observe(place);
    // Larger text can leave the size of the place as it is.
    const texts = new MutationObserver(count);
    const attributeFilter = ["class", "style", "data-jsy-scale"];
    for (let one: HTMLElement | null = place; one; one = one.parentElement)
      texts.observe(one, { attributeFilter });
    destroyed.onDestroy(() => {
      sizes.disconnect();
      texts.disconnect();
    });
  });

  return {
    width: width.asReadonly(),
    atLeast: (limit) => computed(() => width() >= limit),
  };
}
