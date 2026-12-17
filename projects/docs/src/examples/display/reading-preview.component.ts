import {
  JsyButton,
  JsyDisplayControls,
  type JsyDisplaySettings,
  JsySurface,
} from "@24vlh/jsy-angular";
import { Component, inject, signal } from "@angular/core";
import { ReadingPreviewService } from "./reading-preview.service";

@Component({
  selector: "reading-preview",
  imports: [JsyButton, JsyDisplayControls, JsySurface],
  providers: [ReadingPreviewService],
  templateUrl: "./reading-preview.component.html",
})
export class ReadingPreview {
  private readonly store = inject(ReadingPreviewService);
  readonly settings = this.store.settings;
  readonly expanded = signal(false);
  readonly confirming = signal(false);
  readonly pending = signal<JsyDisplaySettings | null>(null);

  request(next: JsyDisplaySettings) {
    if (this.confirming()) this.pending.set(next);
    else this.decide(next);
  }

  decide(next: JsyDisplaySettings) {
    this.settings.set(next);
    this.pending.set(null);
  }

  reset() {
    this.pending.set(null);
    this.store.reset();
  }
}
