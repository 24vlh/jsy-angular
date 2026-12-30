import { JsyButton, JsyNotify } from "@24vlh/jsy-angular";
import { JsySelectionBar } from "@24vlh/jsy-angular/data";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { type JsySegment, JsySegmented } from "@24vlh/jsy-angular/frame";
import { type JsyGridOpening, JsyImageViewer, JsyPictureGrid } from "@24vlh/jsy-angular/media";
import { Component, inject, signal } from "@angular/core";
import { HarbourArchive } from "./harbour-archive.service";

@Component({
  selector: "harbour-archive",
  imports: [
    JsyButton,
    JsyField,
    JsyFieldControl,
    JsyImageViewer,
    JsyPictureGrid,
    JsySegmented,
    JsySelectionBar,
  ],
  templateUrl: "./harbour-archive.component.html",
})
export class HarbourArchivePage {
  private readonly notify = inject(JsyNotify);
  readonly archive = inject(HarbourArchive);
  readonly open = signal<string | null>(null);
  readonly sizes: readonly JsySegment[] = [
    { value: "small", label: "Small" },
    { value: "standard", label: "Standard" },
    { value: "large", label: "Large" },
  ];

  show({ picture, event }: JsyGridOpening) {
    // A film has a page of its own, so its link leads there.
    if (picture.href) return;
    event.preventDefault();
    this.open.set(picture.id);
  }

  collect() {
    const { size } = this.archive.chosen().ids;
    this.notify.show(size === 1 ? "1 is in the album." : `${size} are in the album.`);
  }
}
