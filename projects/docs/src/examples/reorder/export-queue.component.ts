import { JsyReorder } from "@24vlh/jsy-angular/data";
import { Component, signal } from "@angular/core";

@Component({
  selector: "export-queue",
  host: { class: "jsy-stack" },
  imports: [JsyReorder],
  templateUrl: "./export-queue.component.html",
})
export class ExportQueue {
  readonly order = signal<readonly string[]>(["Poster", "Trailer", "Subtitles", "Audio mix"]);
}
