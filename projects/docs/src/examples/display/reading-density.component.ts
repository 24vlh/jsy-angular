import { JsyDisplayControls, type JsyDisplaySettings, JsySurface } from "@24vlh/jsy-angular";
import { Component, signal } from "@angular/core";
@Component({
  selector: "reading-density",
  imports: [JsySurface, JsyDisplayControls],
  templateUrl: "./reading-density.component.html",
})
export class ReadingDensity {
  readonly settings = signal<JsyDisplaySettings>({
    appearance: "light",
    theme: "blue",
    density: "regular",
    scale: "100",
  });
  readonly initial = this.settings();
}
