import { expandIcon, zoomInIcon } from "@24vlh/jsy-css/icons/core.js";
import {
  booleanAttribute,
  Component,
  computed,
  type InputSignal,
  inject,
  input,
} from "@angular/core";
import { JsyIcon, type JsyIconData } from "../icon";
import type { JsyImageIcon, JsyImageIndicator } from "./image-state";
import { JsyImageViewer } from "./image-viewer";
import { JsyPicture } from "./picture";

@Component({
  imports: [JsyIcon, JsyPicture],
  selector: "figure[jsyImageFigure]",
  host: { class: "jsy-figure" },
  template: `
    @if (item(); as image) {
      <jsy-picture [src]="image.thumbnail ?? image.src" [alt]="image.alt" [width]="image.width"
        [height]="image.height" [srcset]="image.srcset ?? null" [sizes]="image.sizes ?? null"
        [priority]="priority()" [attr.data-jsy-image]="image.id">
        <a class="jsy-media__expand" [href]="image.src" aria-haspopup="dialog"
          [attr.aria-label]="viewer.words().enlarge(image.title)"
          [attr.data-jsy-expand]="indicator() === 'always' ? 'always' : indicator() === 'hover' ? 'true' : 'false'"
          [attr.data-jsy-expand-icon]="icon()" (click)="viewer.open($event,image.id)">
          <svg data-arrows [jsyIcon]="expandIcon"></svg>
          <svg data-magnifier [jsyIcon]="zoomInIcon"></svg>
        </a>
      </jsy-picture>
      <figcaption class="jsy-figure__caption">
        <strong>{{image.title}}</strong>
        @if (image.caption) { <span>{{image.caption}}</span> }
        @if (image.credit) { <span class="jsy-figure__credit">{{image.credit}}</span> }
      </figcaption>
    }
  `,
})
export class JsyImageFigure {
  protected readonly expandIcon: JsyIconData = expandIcon;
  protected readonly zoomInIcon: JsyIconData = zoomInIcon;
  readonly id = input.required<string>({ alias: "jsyImageFigure" });
  /** For the first picture of a page. */
  readonly priority = input(false, { transform: booleanAttribute });
  readonly indicator: InputSignal<JsyImageIndicator> = input<JsyImageIndicator>("cursor");
  readonly icon: InputSignal<JsyImageIcon> = input<JsyImageIcon>("arrows");
  protected readonly viewer = inject(JsyImageViewer);
  protected readonly item = computed(() => this.viewer.image(this.id()));
}
