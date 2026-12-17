import { Component, computed, type InputSignal, inject, input } from "@angular/core";
import type { JsyImageIcon, JsyImageIndicator } from "./image-state";
import { JsyImageViewer } from "./image-viewer";

@Component({
  selector: "figure[jsyImageFigure]",
  host: { class: "jsy-figure" },
  template: `
    @if (item(); as image) {
      <div class="jsy-media">
        <img [src]="image.thumbnail ?? image.src" [alt]="image.alt" [attr.width]="image.width"
          [attr.height]="image.height" [attr.data-jsy-image]="image.id" loading="lazy"/>
        <a class="jsy-media__expand" [href]="image.src" aria-haspopup="dialog"
          [attr.aria-label]="viewer.labels().enlarge(image.title)"
          [attr.data-jsy-expand]="indicator() === 'always' ? 'always' : indicator() === 'hover' ? 'true' : 'false'"
          [attr.data-jsy-expand-icon]="icon()" (click)="viewer.open($event,image.id)">
          <svg class="jsy-icon" aria-hidden="true" viewBox="0 0 24 24">
            <path data-arrows d="M14 4h6v6M20 4l-7 7M10 20H4v-6m0 6 7-7"/>
            <g data-magnifier><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6M7 10h6M10 7v6"/></g>
          </svg>
        </a>
      </div>
      <figcaption class="jsy-figure__caption">
        <strong>{{image.title}}</strong>
        @if (image.caption) { <span>{{image.caption}}</span> }
        @if (image.credit) { <span class="jsy-figure__credit">{{image.credit}}</span> }
      </figcaption>
    }
  `,
})
export class JsyImageFigure {
  readonly id = input.required<string>({ alias: "jsyImageFigure" });
  readonly indicator: InputSignal<JsyImageIndicator> = input<JsyImageIndicator>("cursor");
  readonly icon: InputSignal<JsyImageIcon> = input<JsyImageIcon>("arrows");
  protected readonly viewer = inject(JsyImageViewer);
  protected readonly item = computed(() => this.viewer.image(this.id()));
}
