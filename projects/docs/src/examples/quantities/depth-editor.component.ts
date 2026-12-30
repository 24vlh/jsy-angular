import { JsyButton } from "@24vlh/jsy-angular";
import { JsyQuantity } from "@24vlh/jsy-angular/forms";
import { Component, inject, signal } from "@angular/core";
import { DepthEditorService } from "./depth-editor.service";

@Component({
  selector: "depth-editor",
  imports: [JsyButton, JsyQuantity],
  providers: [DepthEditorService],
  templateUrl: "./depth-editor.component.html",
})
export class DepthEditor {
  private readonly store = inject(DepthEditorService);
  readonly saved = this.store.saved;
  readonly limit = this.store.limit;
  readonly depth = signal<number | null>(this.saved());
  readonly waiting = signal(false);
  /** The control names a problem after a visit. A check from outside shows it at once. */
  readonly checked = signal(false);

  save(event: Event, reading: JsyQuantity) {
    event.preventDefault();
    const depth = this.depth();
    this.checked.set(true);
    if (depth === null || !reading.accepted()) return reading.focus();
    this.saved.set(depth);
  }

  restore(reading: JsyQuantity) {
    this.checked.set(false);
    this.depth.set(this.saved());
    reading.reset();
  }

  async changeLimit() {
    this.waiting.set(true);
    await this.store.changeLimit();
    this.waiting.set(false);
    this.checked.set(true);
  }
}
