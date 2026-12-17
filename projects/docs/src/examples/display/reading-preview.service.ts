import type { JsyDisplaySettings } from "@24vlh/jsy-angular";
import { Injectable, signal } from "@angular/core";

const defaults: JsyDisplaySettings = {
  appearance: "light",
  theme: "blue",
  density: "regular",
  scale: "100",
};

@Injectable()
export class ReadingPreviewService {
  readonly settings = signal(defaults);
  reset() {
    this.settings.set(defaults);
  }
}
