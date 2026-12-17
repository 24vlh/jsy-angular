import { JsyButton } from "@24vlh/jsy-angular";
import {
  applyBookmarkChange,
  type JsyBookmarkCollection,
  JsyBookmarks,
  type JsySaveRequest,
} from "@24vlh/jsy-angular/content";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { Component, computed, signal } from "@angular/core";

@Component({
  selector: "catalogue-check",
  imports: [JsyBookmarks, JsyButton, JsyField, JsyFieldControl],
  template: `
   <div class="jsy-stack">
     <jsy-field controlId="catalogue-state" label="Catalogue">
       <select #state jsyFieldControl class="jsy-select" (change)="change(state.value)">
         <option value="current">Available</option>
         <option value="offline">Offline</option>
         <option value="missing">Passage removed</option>
         <option value="revised">Recording revised</option>
       </select>
     </jsy-field>
     <jsy-bookmarks [collection]="view()" [removing]="pending()?.item.id ?? null" [labels]="labels"
       (saveRequested)="hold($event)" (resumeRequested)="read($event.item.id)"/>
     <div class="jsy-cluster">
       <button type="button" jsyButton [disabled]="!pending()" (click)="finish()">Return removal result</button>
     </div>
     <span role="status">{{message()}}</span>
   </div>
 `,
})
export class CatalogueCheck {
  readonly labels = { heading: "Listening notes", empty: "No saved notes.", remove: "Remove" };
  readonly message = signal("");
  readonly pending = signal<JsySaveRequest | null>(null);
  readonly collection = signal<JsyBookmarkCollection>({
    profileId: "visitor",
    revision: 0,
    items: [
      { id: "page", version: "1", label: "The crossing" },
      { id: "clip", version: "1", label: "Arrival · 00:28", seconds: 28 },
    ],
  });
  readonly state = signal("current");
  readonly view = computed(() => ({
    ...this.collection(),
    items: this.collection().items.map((item) => ({ ...item, unavailable: this.reason(item.id) })),
  }));

  reason(id: string) {
    if (this.state() === "offline") return "Offline. Availability unknown.";
    if (this.state() === "missing" && id === "page") return "Passage removed.";
    if (this.state() === "revised" && id === "clip") return "Recording revised. Check the timing.";
    return undefined;
  }

  change(value: string) {
    this.state.set(value);
    this.collection.update((list) => ({ ...list, revision: list.revision + 1 }));
    this.message.set(this.pending() ? "Catalogue changed. A reply is still pending." : "");
  }

  read(id: string) {
    this.message.set(
      id === "page"
        ? "The crossing · Fog hid the landing stage."
        : "Transcript at 00:28 · The ferry bell sounds twice.",
    );
  }

  hold(request: JsySaveRequest) {
    if (this.pending()) return;
    this.pending.set(request);
    this.message.set(`Waiting to remove ${request.item.label}.`);
  }

  finish() {
    const request = this.pending();
    if (!request) return;
    const next = applyBookmarkChange(this.collection(), request);
    if (next) this.collection.set(next);
    this.message.set(next ? "Bookmark removed." : "Catalogue changed. Nothing removed.");
    this.pending.set(null);
  }
}
