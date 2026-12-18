import { ChangeDetectionStrategy, Component, input } from "@angular/core";

/** One drawing in a JSY CSS icon set, in a 24 by 24 view box. */
export interface JsyIconData {
  readonly d: string;
  readonly solid: boolean;
}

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
    "[class.jsy-icon--solid]": "jsyIcon().solid",
    "[class.jsy-icon--compact]": 'size() === "compact"',
    "[class.jsy-icon--large]": 'size() === "large"',
  },
  template: `<svg:path [attr.d]="jsyIcon().d"/>`,
})
export class JsyIcon {
  readonly jsyIcon = input.required<JsyIconData>();
  readonly size = input<JsyIconSize>("standard");
}
