import { ChangeDetectionStrategy, Component, input } from "@angular/core";

/** One drawing in a JSY CSS icon group, in a 24 by 24 view box. */
export interface JsyIconData {
  readonly d: string;
  readonly solid: boolean;
  readonly surface: string;
}

/** "standard" is the look of every JSY application. The others are for a page with a character of its own. */
export type JsyIconContext = "standard" | "saas" | "desktop" | "workstation" | "website" | "social";
export type JsyIconSize = "compact" | "standard" | "large";

/** Decorative inline drawing. Give the surrounding action a text label. */
@Component({
  selector: "svg[jsyIcon]",
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: "jsy-icon",
    viewBox: "0 0 24 24",
    "aria-hidden": "true",
    focusable: "false",
    "[class.jsy-icon--saas]": 'context() === "saas"',
    "[class.jsy-icon--desktop]": 'context() === "desktop"',
    "[class.jsy-icon--workstation]": 'context() === "workstation"',
    "[class.jsy-icon--website]": 'context() === "website"',
    "[class.jsy-icon--social]": 'context() === "social"',
    "[class.jsy-icon--solid]": "jsyIcon().solid",
    "[class.jsy-icon--compact]": 'size() === "compact"',
    "[class.jsy-icon--large]": 'size() === "large"',
  },
  template: `
    <svg:path [attr.d]="jsyIcon().d"/>
    <svg:path class="jsy-icon__surface" [attr.d]="jsyIcon().surface"/>
  `,
})
export class JsyIcon {
  readonly jsyIcon = input.required<JsyIconData>();
  readonly context = input<JsyIconContext>("standard");
  readonly size = input<JsyIconSize>("standard");
}
