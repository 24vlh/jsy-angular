import { JsyImageFigure, type JsyImageLabels, JsyImageViewer } from "@24vlh/jsy-angular/media";
import { Component, DestroyRef, inject, signal } from "@angular/core";

@Component({
  selector: "proof-copy",
  imports: [JsyImageFigure, JsyImageViewer],
  template: `
    <jsy-image-viewer titleId="proof-title" [items]="proofs()" [labels]="labels"
      [zoomAllowed]="false" (retryRequested)="restore($event)">
      <figure jsyImageFigure="cover" indicator="always" icon="magnifier"></figure>
    </jsy-image-viewer>
  `,
})
export class ProofCopy {
  readonly labels: JsyImageLabels = {
    title: "Cover proof",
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
  private readonly svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="400" viewBox="0 0 500 200">
    <rect width="500" height="200" fill="#172747"/>
    <circle cx="295" cy="98" r="77" fill="#ff9769"/>
    <path d="M0 190 121 72 257 200H0Z" fill="#53b9b6"/>
    <path d="M84 200 262 100 438 200Z" fill="#5066b5"/>
    <path d="M275 200 418 60 510 140V200Z" fill="#75cebb"/>
    <path d="M48 46H173M48 58H125" stroke="#fff4c2" stroke-width="5"/>
  </svg>`;
  private readonly thumbnail = URL.createObjectURL(new Blob([this.svg], { type: "image/svg+xml" }));
  // Simulate an incomplete response. The thumbnail stays available throughout.
  private readonly incomplete = URL.createObjectURL(new Blob(["<svg"], { type: "image/svg+xml" }));
  readonly proofs = signal([
    {
      id: "cover",
      title: "Festival cover",
      thumbnail: this.thumbnail,
      src: this.incomplete,
      alt: "A coral sun rises behind three angular hills.",
      width: 1000,
      height: 400,
    },
  ]);

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      URL.revokeObjectURL(this.thumbnail);
      URL.revokeObjectURL(this.incomplete);
    });
  }

  restore(id: string) {
    this.proofs.update((items) =>
      items.map((item) => (item.id === id ? { ...item, src: this.thumbnail } : item)),
    );
  }
}
