import { JsyButton } from "@24vlh/jsy-angular";
import {
  applyBookmarkChange,
  type JsyBookmarkCollection,
  JsyBookmarks,
  JsySave,
  type JsySaveRequest,
} from "@24vlh/jsy-angular/content";
import { Location } from "@angular/common";
import { Component, inject, signal } from "@angular/core";

@Component({
  selector: "save-article",
  imports: [JsyButton, JsySave, JsyBookmarks],
  templateUrl: "./save-article.component.html",
})
export class SaveArticle {
  readonly list = signal<JsyBookmarkCollection>({ profileId: "reader", revision: 0, items: [] });
  private readonly location = inject(Location);
  readonly article = {
    id: "lanterns",
    label: "The lantern maker",
    version: "first",
    href: `${this.location.prepareExternalUrl(this.location.path() || "/")}#lanterns`,
  };
  readonly labels = { heading: "Reading list", empty: "Your list is empty.", remove: "Remove" };

  save(change: JsySaveRequest) {
    this.list.update((current) => applyBookmarkChange(current, change) ?? current);
  }
}
