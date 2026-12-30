import { afterRenderEffect, Directive, ElementRef, inject, input } from "@angular/core";

/**
 * The panel around the steps of signing in. When the step changes, focus moves to the heading of
 * the new one, so that a screen reader says where the person is.
 */
@Directive({
  selector: "[jsySignIn]",
  host: { class: "jsy-sign-in" },
})
export class JsySignIn {
  /** The step that is on the page. Each step has a heading and the class jsy-sign-in__step. */
  readonly step = input.required<string>({ alias: "jsySignIn" });

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    let last: string | undefined;
    afterRenderEffect(() => {
      const step = this.step();
      const first = last === undefined;
      const same = last === step;
      last = step;
      if (first || same) return;
      const place = host.querySelector<HTMLElement>(".jsy-sign-in__step:not([hidden])");
      place?.setAttribute("data-jsy-arrived", "");
      const heading = place?.querySelector<HTMLElement>("h1,h2,h3,h4,h5,h6");
      if (!heading) return;
      heading.tabIndex = -1;
      heading.focus();
    });
  }
}
