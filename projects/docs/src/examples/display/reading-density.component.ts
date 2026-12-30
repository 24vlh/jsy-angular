import { type JsyDisplayChoice, JsyDisplayControls, JsySurface } from "@24vlh/jsy-angular";
import { Component, signal } from "@angular/core";
@Component({
  selector: "reading-density",
  imports: [JsySurface, JsyDisplayControls],
  templateUrl: "./reading-density.component.html",
})
export class ReadingDensity {
  readonly settings = signal<JsyDisplayChoice>({
    appearance: "light",
    theme: "blue",
    density: "regular",
    scale: "100",
    motion: "system",
  });
  readonly initial = this.settings();
}
