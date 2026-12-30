import { Directive, input } from "@angular/core";
import type { JsyButtonGround } from "./button";

/**
 * What lies behind the words of every second button in this place, also of those that a control of
 * this library draws. Main, red and neutral buttons keep their own.
 */
@Directive({
  selector: "[jsySecondButtons]",
  host: {
    "[class.jsy-buttons-solid]": 'jsySecondButtons() === "solid"',
    "[class.jsy-buttons-glass]": 'jsySecondButtons() === "glass"',
    "[class.jsy-buttons-soft]": 'jsySecondButtons() === "soft"',
    "[class.jsy-buttons-line]": 'jsySecondButtons() === "line"',
  },
})
export class JsySecondButtons {
  /** Without a value it stays as it is around this place. */
  readonly jsySecondButtons = input.required<JsyButtonGround | undefined>();
}
