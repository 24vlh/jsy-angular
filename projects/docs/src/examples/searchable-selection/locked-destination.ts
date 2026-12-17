import { JsyButton } from "@24vlh/jsy-angular";
import { JsySearchSelect } from "@24vlh/jsy-angular/forms";
import { Component, computed, signal } from "@angular/core";
@Component({
  selector: "locked-destination",
  imports: [JsyButton, JsySearchSelect],
  template: `
    <div class="jsy-stack">
      <jsy-search-select controlId="target-folder" label="Destination" browseLabel="Browse folders"
        clearLabel="Clear folder" loadingLabel="Checking…" [disabled]="locked()" [selected]="value()"
        [results]="results()" (queryChanged)="query.set($event)" (selectionRequested)="value.set(folder)" (cleared)="value.set(null)" />
      <button jsyButton type="button" (click)="locked.set(!locked())">{{locked() ? 'Unlock' : 'Lock'}}</button>
    </div>
  `,
})
export class LockedDestination {
  readonly locked = signal(true);
  readonly folder = { id: "local", label: "Local archive" };
  readonly value = signal<{ id: string; label: string } | null>(this.folder);
  readonly query = signal({ resultId: 0, query: "" });
  readonly results = computed(() => {
    const q = this.query();
    const match = this.folder.label.toLowerCase().includes(q.query.toLowerCase());
    return {
      resultId: q.resultId,
      options: match ? [this.folder] : [],
      status: match ? "1 folder" : "No folders",
    };
  });
}
