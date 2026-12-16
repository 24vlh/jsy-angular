import { booleanAttribute, Directive, input } from "@angular/core";

export type JsyButtonVariant = "default" | "primary" | "quiet" | "ink" | "negative";

/** The native button retains type, form, accessible name and activation. */
@Directive({
  selector: "button[jsyButton]",
  host: {
    class: "jsy-button",
    "[class.jsy-button--primary]": 'variant() === "primary"',
    "[class.jsy-button--quiet]": 'variant() === "quiet"',
    "[class.jsy-button--negative]": 'variant() === "negative"',
    "[class.jsy-button--ink]": 'variant() === "ink"',
    "[disabled]": "disabled() || busy()",
    "[attr.aria-busy]": 'busy() ? "true" : null',
  },
})
export class JsyButton {
  readonly variant = input<JsyButtonVariant>("default");
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly busy = input(false, { transform: booleanAttribute });
}
