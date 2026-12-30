import { computed, Directive, inject, input, model, output } from "@angular/core";
import { JsyButton } from "../button";
import {
  bookmarkIndex,
  type JsyBookmark,
  type JsyBookmarkCollection,
  type JsySaveRequest,
  sameDestination,
  saveRequest,
} from "./bookmark-state";

/** Saves one thing. The page keeps the answer. The name stays the same while it is pressed. */
@Directive({
  selector: "button[jsyButton][jsySaved]",
  host: {
    type: "button",
    "[attr.aria-pressed]": "saved()",
    "(click)": "saved.set(!saved())",
  },
})
export class JsySaved {
  readonly saved = model(false, { alias: "jsySaved" });
}

/** Saves into a list that several pages or devices share. The host accepts or refuses each change. */
@Directive({
  selector: "button[jsyButton][jsySave]",
  host: {
    type: "button",
    "[attr.aria-pressed]": "saved()",
    "(click)": "toggle()",
  },
})
export class JsySave {
  readonly item = input.required<JsyBookmark | null>({ alias: "jsySave" });
  readonly collection = input.required<JsyBookmarkCollection>();
  readonly saveRequested = output<JsySaveRequest>();
  private readonly current = computed(() =>
    bookmarkIndex(this.collection().items).get(this.item()?.id ?? ""),
  );
  protected readonly saved = computed(() => {
    const item = this.item();
    const current = this.current();
    return !!item && !!current && sameDestination(current, item);
  });

  constructor() {
    // Another version of the same thing is saved already. The bookmark list explains that.
    inject(JsyButton).heldBy.set(
      () => !this.item() || !!this.item()?.unavailable || (!!this.current() && !this.saved()),
    );
  }

  protected toggle() {
    const item = this.item();
    if (item)
      this.saveRequested.emit(
        saveRequest(this.collection(), this.current() ?? item, !this.saved()),
      );
  }
}
