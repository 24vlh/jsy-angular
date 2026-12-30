import {
  type JsyGridOpening,
  type JsyGridPicture,
  JsyImageViewer,
  JsyPictureGrid,
} from "@24vlh/jsy-angular/media";
import { Component, signal } from "@angular/core";

const drawn = (sky: string, sea: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 80 60"><path fill="${sky}" d="M0 0h80v60H0z"/><path fill="${sea}" d="M0 38h80v22H0z"/><path fill="#fff1d2" d="M52 14h8l3 26H49z"/><path fill="#dc583f" d="M51 23h10l1 7H50zM51 14l5-6 5 6z"/></svg>`,
  )}`;

@Component({
  selector: "pier-pictures",
  imports: [JsyImageViewer, JsyPictureGrid],
  template: `
    <jsy-picture-grid label="The pier in one day" [pictures]="pictures" (openRequested)="show($event)"/>
    <jsy-image-viewer [items]="pictures" [(activeId)]="open" [labels]="{ title: 'The pier in one day' }"/>
  `,
})
export class PierPictures {
  readonly open = signal<string | null>(null);
  readonly pictures: readonly JsyGridPicture[] = [
    {
      id: "dawn",
      title: "Dawn",
      alt: "The lighthouse in pink light",
      src: drawn("#f0b8a6", "#5f7f97"),
    },
    {
      id: "noon",
      title: "Noon",
      alt: "The lighthouse in full sun",
      src: drawn("#8fd0e6", "#1f7f9c"),
    },
    {
      id: "rain",
      title: "Rain",
      alt: "The lighthouse in grey rain",
      src: drawn("#8d99a3", "#4d5c68"),
    },
    {
      id: "night",
      title: "Night",
      alt: "The lighthouse at night",
      src: drawn("#1f3562", "#102943"),
    },
  ];

  show({ picture, event }: JsyGridOpening) {
    event.preventDefault();
    this.open.set(picture.id);
  }
}
