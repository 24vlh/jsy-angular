import core from "@24vlh/jsy-css/icons/core.json" with { type: "json" };
import { Component, computed, type InputSignal, inject, input } from "@angular/core";
import { JsyIcon, type JsyIconData } from "../icon";
import type { JsyImageIcon, JsyImageIndicator } from "./image-state";
import { JsyImageViewer } from "./image-viewer";

@Component({
  imports: [JsyIcon],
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
          <svg data-arrows [jsyIcon]="expandIcon" context="website"></svg>
          <svg data-magnifier [jsyIcon]="zoomInIcon" context="website"></svg>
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
  protected readonly expandIcon: JsyIconData = core.expand;
  protected readonly zoomInIcon: JsyIconData = core.zoomIn;
  readonly id = input.required<string>({ alias: "jsyImageFigure" });
  readonly indicator: InputSignal<JsyImageIndicator> = input<JsyImageIndicator>("cursor");
  readonly icon: InputSignal<JsyImageIcon> = input<JsyImageIcon>("arrows");
  protected readonly viewer = inject(JsyImageViewer);
  protected readonly item = computed(() => this.viewer.image(this.id()));
}
