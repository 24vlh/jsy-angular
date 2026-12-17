import { JsyButton } from "@24vlh/jsy-angular";
import { JsyQuantity, type JsyQuantityEdit } from "@24vlh/jsy-angular/forms";
import {
  afterRenderEffect,
  Component,
  inject,
  type OnDestroy,
  signal,
  viewChild,
} from "@angular/core";
import { DepthEditorService } from "./depth-editor.service";

@Component({
  selector: "depth-editor",
  imports: [JsyButton, JsyQuantity],
  providers: [DepthEditorService],
  templateUrl: "./depth-editor.component.html",
})
export class DepthEditor implements OnDestroy {
  readonly store = inject(DepthEditorService);
  readonly saved = this.store.saved;
  readonly limit = this.store.limit;
  readonly waiting = this.store.waiting;
  readonly error = signal<string | null>(null);
  private readonly depth = viewChild.required(JsyQuantity);
  private frame = 0;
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

  ngOnDestroy() {
    if (this.frame) cancelAnimationFrame(this.frame);
  }
}
