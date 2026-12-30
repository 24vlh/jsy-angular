import type { JsyPlaceRequest, JsyReadRequest } from "@24vlh/jsy-angular/content";
import { Injectable, signal } from "@angular/core";

// Keep this edition in memory across visits in the same Angular application.
@Injectable({ providedIn: "root" })
export class LightJournalService {
  readonly edition = "night-watch-v1";
  readonly read = signal<readonly string[]>([]);
  readonly place = signal<string | null>(null);

  mark({ documentId, sectionId, read }: JsyReadRequest) {
    if (documentId !== this.edition) return;
    this.read.update((previous) => {
      const next = new Set(previous);
      if (read) next.add(sectionId);
      else next.delete(sectionId);
      return [...next];
    });
  }

  save(request: JsyPlaceRequest) {
    if (request.documentId === this.edition) this.place.set(request.sectionId);
  }

  clearMarks() {
    this.read.set([]);
  }
}
