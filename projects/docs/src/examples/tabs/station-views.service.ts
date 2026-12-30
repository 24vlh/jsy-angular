import type { JsyTabItem } from "@24vlh/jsy-angular";
import { Injectable, signal } from "@angular/core";

const views: readonly JsyTabItem[] = [
  { id: "overview", label: "Overview" },
  { id: "activity", label: "Activity" },
  { id: "archive", label: "Archive", disabled: true },
  { id: "notes", label: "Notes" },
];

@Injectable()
export class StationViewsService {
  readonly items = signal(views);
  closeActivity() {
    this.items.set(views.filter((item) => item.id !== "activity"));
  }
  reset() {
    this.items.set(views);
  }
}
