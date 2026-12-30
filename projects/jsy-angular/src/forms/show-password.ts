import { Directive, effect, input, linkedSignal, untracked } from "@angular/core";

/** Show or hide what was typed. The field is a password again before its form is sent. */
@Directive({
  selector: "button[jsyShowPassword]",
  exportAs: "jsyShowPassword",
  host: {
    type: "button",
    "[attr.aria-pressed]": "shown()",
    "(click)": "visible.set(!visible())",
  },
})
export class JsyShowPassword {
  /** The password field. */
  readonly field = input.required<HTMLInputElement>({ alias: "jsyShowPassword" });
  protected readonly visible = linkedSignal({
    source: this.field,
    computation: () => false,
  });
  readonly shown = this.visible.asReadonly();

  /** Make it readable, for example when your application suggests a password. */
  show() {
    untracked(() => this.visible.set(true));
  }

  hide() {
    untracked(() => this.visible.set(false));
  }

  constructor() {
    effect((cleanup) => {
      const field = this.field();
      if (!this.visible()) return;
      // Browsers store and send the value by the type the field has at that moment.
      const hide = () => {
        field.type = "password";
        this.visible.set(false);
      };
      field.type = "text";
      field.form?.addEventListener("submit", hide);
      cleanup(() => {
        field.type = "password";
        field.form?.removeEventListener("submit", hide);
      });
    });
  }
}
