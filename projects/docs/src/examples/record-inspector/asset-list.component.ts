import { JsyButton } from "@24vlh/jsy-angular";
import {
  JsyScopedSelection,
  type JsySelectionCounts,
  type JsySelectionSnapshot,
} from "@24vlh/jsy-angular/operations";
import { Component, signal } from "@angular/core";
@Component({
  selector: "asset-list",
  imports: [JsyButton, JsyScopedSelection],
  templateUrl: "./asset-list.component.html",
})
export class AssetList {
  readonly items = ["Cover", "Trailer"].map((id) => ({
    id,
    label: id,
    selectLabel: `Select ${id}`,
    inspectLabel: `Inspect ${id}`,
  }));
  readonly state = signal<JsySelectionSnapshot>({
    revision: 1,
    items: this.items,
    activeId: "Cover",
    checkedIds: [],
  });
  readonly summary = (counts: JsySelectionCounts) => `${counts.checked} selected`;
  update(ids: readonly string[], activeId = this.state().activeId) {
    this.state.update((s) => ({ ...s, revision: s.revision + 1, activeId, checkedIds: ids }));
  }
  toggle(id: string) {
    const ids = this.state().checkedIds;
    this.update(ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]);
  }
}
