import type { JsyDisplayChoice } from "@24vlh/jsy-angular";
import { Injectable, signal } from "@angular/core";

const defaults: JsyDisplayChoice = {
  appearance: "light",
  theme: "blue",
  density: "regular",
  scale: "100",
  motion: "system",
};

@Injectable()
export class ReadingPreviewService {
  readonly settings = signal(defaults);
  reset() {
    this.settings.set(defaults);
  }
}
