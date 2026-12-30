import { eyeIcon, eyeOffIcon } from "@24vlh/jsy-css/icons/core.js";
import {
  afterNextRender,
  afterRenderEffect,
  Directive,
  type ElementRef,
  input,
  model,
  untracked,
  viewChild,
} from "@angular/core";
import { JsyValueControl } from "../forms/value-control";
import type { JsyIconData } from "../icon";
import { injectLabels, type JsyPasswordLabels } from "../labels";

/** What a field for a password has in common, whether somebody has it already or chooses it now. */
@Directive()
export abstract class JsyPasswordControl extends JsyValueControl {
  /** Lives only as long as the form. Never keep it in a store, an address or a log. */
  readonly value = model("");
  readonly labels = input<Partial<JsyPasswordLabels>>({});

  protected readonly visible: JsyIconData = eyeIcon;
  protected readonly hidden: JsyIconData = eyeOffIcon;
  protected readonly words = injectLabels(
    "passwords",
    {
      show: "Show password",
      length: (count) => `${count} characters or more`,
      avoid: "Not your name",
      common: "Not one that everybody tries first",
      open: (rules) => `Still open: ${rules}`,
      met: "The password meets every rule",
      suggest: "Suggest one",
      suggested: "A suggestion is in the field, and it can be read",
      copy: "Copy",
      copied: "Copied",
      manual: "Selected. Press Ctrl+C to copy.",
    },
    this.labels,
  );
  protected readonly field = viewChild.required<ElementRef<HTMLInputElement>>("field");

  constructor() {
    super();
    // Someone may have typed before the page was taken over.
    afterNextRender(() => {
      const { value } = this.field().nativeElement;
      if (value) this.value.set(value);
    });
    afterRenderEffect(() => {
      const value = this.value();
      const field = this.field().nativeElement;
      if (field.value !== value) field.value = value;
    });
  }

  focus(options?: FocusOptions) {
    untracked(() => this.field().nativeElement.focus(options));
  }
}
