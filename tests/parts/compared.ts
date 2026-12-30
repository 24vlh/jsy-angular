import { JsyComparedPictures } from "@24vlh/jsy-angular/media";
import { Component, computed, signal } from "@angular/core";

/** A mark stands at the same part of the picture in each size. */
const drawn = (width: number, height: number, ground: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 80 60"><path fill="${ground}" d="M0 0h80v60H0z"/><path fill="white" d="M8 6h8v6H8z"/></svg>`,
  )}`;

@Component({
  selector: "parts-compared",
  imports: [JsyComparedPictures],
  template: `
    <h1>Compared</h1>
    <jsy-compared-pictures label="The pier" [first]="before" [second]="after()" [width]="800" [height]="600"
      [(form)]="form" [(place)]="place"/>
    <p id="place">{{ place() }}</p><p id="form">{{ form() }}</p>
    <button type="button" id="lose" (click)="lost.set(true)">Lose the second</button>
    <div class="jsy-stack">@for (line of lines; track line) {<p>{{ line }}</p>}</div>
  `,
})
export class Compared {
  readonly form = signal<"beside" | "over" | "turn">("over");
  readonly place = signal(50);
  readonly lost = signal(false);
  readonly lines = Array.from({ length: 40 }, (_, index) => `Line ${index + 1}`);
  readonly before = {
    src: drawn(800, 600, "teal"),
    label: "Before",
    alt: "The pier in calm water",
  };
  readonly after = computed(() => ({
    src: this.lost() ? "/lost.png" : drawn(400, 300, "navy"),
    label: "After",
    alt: "The pier after the storm",
  }));
}
