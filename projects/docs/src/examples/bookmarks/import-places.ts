import {
  applyBookmarkChange,
  compareBookmarks,
  type JsyBookmark,
  type JsyBookmarkCollection,
  JsyBookmarks,
  type JsySaveRequest,
} from "@24vlh/jsy-angular/content";
import { JsyReview, type JsyReviewSnapshot } from "@24vlh/jsy-angular/operations";
import { Component, computed, signal } from "@angular/core";

@Component({
  selector: "import-places",
  imports: [JsyBookmarks, JsyReview],
  template: `
   <div class="jsy-stack">
     <jsy-bookmarks [collection]="saved()" [labels]="{ heading: 'My notebook' }" (saveRequested)="remove($event)"
       (resumeRequested)="open($event.item)"/>
     <jsy-review [labels]="review" [snapshot]="preview()"
       (confirmRequested)="accept($event)"/>
     <span role="status">{{message()}}</span>
   </div>
 `,
})
export class ImportPlaces {
  readonly saved = signal<JsyBookmarkCollection>({
    profileId: "field",
    revision: 0,
    items: [{ id: "chart", version: "1", label: "Chart · edition 1" }],
  });
  readonly incoming = [
    { id: "chart", version: "2", label: "Chart · edition 2" },
    { id: "quay", version: "1", label: "Quay crossing" },
    { id: "quay", version: "1", label: "Quay crossing" },
  ];
  readonly message = signal("");
  readonly diff = computed(() => compareBookmarks(this.saved(), this.incoming));
  readonly review = {
    open: "Preview import",
    title: "Import bookmarks",
    confirm: "Add new bookmarks",
    current: "In notebook",
    proposed: "From field guide",
  };
  readonly preview = computed<JsyReviewSnapshot>(() => {
    const { additions, existing, conflicts } = this.diff();
    const id = this.saved().revision;
    return {
      reviewId: id,
      target: "My notebook",
      scope: "Field guide",
      blockers: additions.length ? [] : ["No new bookmarks."],
      changes: [
        ...additions.map((item) => ({ label: "Add", current: "None", proposed: item.label })),
        ...conflicts.map((pair) => ({
          label: "Different edition · keep current",
          current: pair.current?.label ?? "None",
          proposed: pair.incoming.map((item) => item.label).join(", "),
        })),
      ],
      consequences: [
        `${additions.length} new · ${existing.length} already saved · ${conflicts.length} conflicting`,
      ],
    };
  });

  open(item: JsyBookmark) {
    this.message.set(
      item.id === "quay"
        ? "Crossing · The footbridge connects the landing stage to the market."
        : item.version === "1"
          ? "First edition · The ferry leaves from the east pier."
          : "Second edition · The ferry now leaves from the west pier.",
    );
  }

  accept(id: number) {
    const current = this.saved();
    if (current.revision !== id) return;
    const items = [...current.items, ...this.diff().additions];
    this.saved.set({ ...current, revision: id + 1, items });
    this.message.set("New bookmarks added. Previous entries kept.");
  }

  remove(request: JsySaveRequest) {
    this.saved.update((current) => applyBookmarkChange(current, request) ?? current);
    this.message.set("");
  }
}
