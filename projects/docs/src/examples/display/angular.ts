import {
  JsyButton,
  JsyDisplayControls,
  type JsyDisplaySettings,
  JsySurface,
} from "@24vlh/jsy-angular";
import { Component, signal } from "@angular/core";

const defaults: JsyDisplaySettings = {
  appearance: "light",
  theme: "blue",
  density: "regular",
  scale: "100",
};

@Component({
  selector: "reading-preview",
  imports: [JsyButton, JsyDisplayControls, JsySurface],
  templateUrl: "./angular.html",
})
export class ReadingPreview {
  readonly settings = signal(defaults);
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
    this.decide(defaults);
  }
}
