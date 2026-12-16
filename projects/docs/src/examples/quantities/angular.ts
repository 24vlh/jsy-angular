import { JsyButton } from "@24vlh/jsy-angular";
import { JsyQuantity, type JsyQuantityEdit } from "@24vlh/jsy-angular/forms";
import { afterRenderEffect, Component, type OnDestroy, signal, viewChild } from "@angular/core";

@Component({
  selector: "depth-editor",
  imports: [JsyButton, JsyQuantity],
  templateUrl: "./angular.html",
})
export class DepthEditor implements OnDestroy {
  readonly saved = signal(1.25);
  readonly limit = signal(2);
  readonly waiting = signal(false);
  readonly error = signal<string | null>(null);
  private readonly depth = viewChild.required(JsyQuantity);
  private frame = 0;
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    // Recheck the live input after the browser has applied the new maximum.
    afterRenderEffect(() => {
      this.limit();
      this.validate(this.depth().read());
    });
  }

  validate(edit: JsyQuantityEdit) {
    const messages = {
      badInput: "Finish entering a number.",
      valueMissing: "Enter a depth.",
      rangeUnderflow: "Enter zero or a positive depth.",
      rangeOverflow: `Enter a depth of ${this.limit()} m or less.`,
      stepMismatch: "Use steps of 0.25 m.",
    };
    this.error.set(edit.issue ? messages[edit.issue] : null);
  }

  save(event: Event, depth: JsyQuantity) {
    event.preventDefault();
    const edit = depth.read();
    this.validate(edit);
    if (edit.issue || edit.value === null) return depth.focus();
    this.saved.set(edit.value);
  }

  reset(depth: JsyQuantity) {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.validate(depth.read()));
  }

  changeLimit() {
    if (this.limit() === 1) return this.limit.set(2);
    this.waiting.set(true);
    this.timer = setTimeout(() => {
      this.waiting.set(false);
      this.limit.set(1);
    }, 1200);
  }

  ngOnDestroy() {
    clearTimeout(this.timer);
    if (this.frame) cancelAnimationFrame(this.frame);
  }
}
