import {
  booleanAttribute,
  computed,
  Directive,
  ElementRef,
  InjectionToken,
  inject,
  input,
  signal,
} from "@angular/core";
import { QuickEnter } from "./quick-enter";
import { SafariFocus } from "./safari-focus";

export type JsyButtonVariant = "default" | "primary" | "quiet" | "negative";
/** A main button has the colour of the application, or it is black in light and white in dark. */
export type JsyButtonColour = "app" | "neutral";
/** Full, letting a quarter of the picture through, a share of the text colour, or a line alone. */
export type JsyButtonGround = "solid" | "glass" | "soft" | "line";

/** @internal What the place around a main button says about its colour. */
export const MAIN_BUTTONS = new InjectionToken<() => JsyButtonColour>("JSY main buttons", {
  factory: () => () => "app",
});

/**
 * A native button or a link that looks like one. Type, form, name and activation stay native.
 * A busy button keeps the keyboard focus and ignores presses.
 */
@Directive({
  selector: "button[jsyButton],a[jsyButton]",
  host: {
    class: "jsy-button",
    "[class.jsy-button--primary]": 'variant() === "primary"',
    "[class.jsy-button--neutral]": "neutral()",
    "[class.jsy-buttons-solid]": 'ground() === "solid"',
    "[class.jsy-buttons-glass]": 'ground() === "glass"',
    "[class.jsy-buttons-soft]": 'ground() === "soft"',
    "[class.jsy-buttons-line]": 'ground() === "line"',
    "[class.jsy-button--quiet]": 'variant() === "quiet"',
    "[class.jsy-button--negative]": 'variant() === "negative"',
    "[attr.disabled]": 'native && disabled() ? "" : null',
    "[attr.aria-disabled]": 'idle() ? "true" : null',
    "[attr.aria-busy]": 'busy() ? "true" : null',
  },
})
export class JsyButton {
  readonly variant = input<JsyButtonVariant>("default");
  /** The colour of a main button. The other variants have none. Without a value the place decides. */
  readonly colour = input<JsyButtonColour>();
  /** What lies behind the words of a second button. Without a value the place decides. */
  readonly ground = input<JsyButtonGround>();
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly busy = input(false, { transform: booleanAttribute });
  /** Unavailable for now, but still reachable with the keyboard, so its reason can be read. */
  readonly softDisabled = input(false, { transform: booleanAttribute });

  /** @internal Another directive on the same button can hold it back. */
  readonly heldBy = signal<() => boolean>(() => false);

  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly place = inject(MAIN_BUTTONS);
  protected readonly neutral = computed(
    () => this.variant() === "primary" && (this.colour() ?? this.place()) === "neutral",
  );
  protected readonly native = this.element.tagName === "BUTTON";
  protected readonly idle = computed(
    () =>
      this.busy() || this.softDisabled() || this.heldBy()() || (!this.native && this.disabled()),
  );

  constructor() {
    inject(SafariFocus);
    const { drawNow } = inject(QuickEnter);
    // A listener of its own, because Angular joins all others on the element into one.
    this.element.addEventListener?.(
      "click",
      (event) => {
        // A press right after the last letter comes before the page says that the button can be used.
        if (this.idle()) drawNow();
        if (!this.idle()) return;
        event.preventDefault();
        event.stopImmediatePropagation();
      },
      { capture: true },
    );
  }
}
