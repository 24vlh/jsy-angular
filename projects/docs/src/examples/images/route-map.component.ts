import { JsyImageFigure, type JsyImageLabels, JsyImageViewer } from "@24vlh/jsy-angular/media";
import { Component, DestroyRef, inject } from "@angular/core";

@Component({
  selector: "route-map",
  imports: [JsyImageFigure, JsyImageViewer],
  templateUrl: "./route-map.component.html",
})
export class RouteMap {
  readonly labels: JsyImageLabels = {
    title: "Transfer map",
    enlarge: (title) => `Enlarge ${title}`,
    position: (number, total) => `${number} of ${total}`,
    previous: "Previous image",
    next: "Next image",
    close: "Close viewer",
    detail: "Full detail",
    fit: "Fit image",
    loading: "Loading image…",
    unavailable: "Image unavailable.",
    retry: "Retry image",
  };
  private readonly draw = (width: number) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${width * 0.4}" viewBox="0 0 500 200">
    <rect width="500" height="200" fill="#fcf1da"/>
    <path d="M-20 177 97 108 258 174 511 76" fill="none" stroke="#b0dbe4" stroke-width="38"/>
    <g fill="none" stroke-width="11" stroke-linecap="round">
      <path d="M35 44H176L232 100H358L413 155H465" stroke="#c04936"/>
      <path d="M35 157H172L229 100H307L366 41H465" stroke="#126880"/>
    </g>
    <g fill="white" stroke="#183452" stroke-width="4">
      <circle cx="35" cy="44" r="9"/><circle cx="35" cy="157" r="9"/>
      <circle cx="128" cy="44" r="7"/><circle cx="128" cy="157" r="7"/>
      <rect x="241" y="89" width="39" height="22" rx="11"/>
      <circle cx="416" cy="41" r="7"/><circle cx="465" cy="41" r="9"/>
      <circle cx="465" cy="155" r="9"/>
    </g>
    <text x="260" y="76" font-family="sans-serif" font-size="18" text-anchor="middle" fill="#183452">Market</text>
  </svg>`;
  private readonly url = URL.createObjectURL(
    new Blob([this.draw(2100)], { type: "image/svg+xml" }),
  );
  readonly maps = [
    {
      id: "market",
      title: "Market interchange",
      src: this.url,
      thumbnail: `data:image/svg+xml,${encodeURIComponent(this.draw(700))}`,
      width: 700,
      height: 280,
      alt: "The red and blue routes meet at Market before crossing the river.",
    },
  ];

  constructor() {
    inject(DestroyRef).onDestroy(() => URL.revokeObjectURL(this.url));
  }
}
