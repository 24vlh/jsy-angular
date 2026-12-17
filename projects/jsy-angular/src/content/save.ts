import { computed, Directive, inject, input, output } from "@angular/core";
import { JsyButton } from "../button";
import {
  bookmarkIndex,
  type JsyBookmark,
  type JsyBookmarkCollection,
  type JsySaveRequest,
  sameDestination,
  saveRequest,
} from "./bookmark-state";

/** The host supplies a stable accessible name and the accepted collection. */
@Directive({
  selector: "button[jsyButton][jsySave]",
  host: {
    type: "button",
    "[attr.aria-pressed]": "saved()",
    "[attr.aria-disabled]": "blocked() ? true : null",
    "(click)": "toggle()",
  },
})
export class JsySave {
  readonly item = input.required<JsyBookmark | null>({ alias: "jsySave" });
  readonly collection = input.required<JsyBookmarkCollection>();
  readonly saveRequested = output<JsySaveRequest>();
  private readonly button = inject(JsyButton);
  private readonly index = computed(() => bookmarkIndex(this.collection().items));
  private readonly current = computed(() => this.index().get(this.item()?.id ?? ""));
  protected readonly saved = computed(() => {
    const item = this.item();
    const current = this.current();
    return !!item && !!current && sameDestination(current, item);
  });
  protected readonly blocked = computed(
    () => !this.item() || !!this.item()?.unavailable || (!!this.current() && !this.saved()),
  );

  protected toggle() {
    const item = this.item();
    if (!item || this.blocked() || this.button.busy() || this.button.disabled()) return;
    this.saveRequested.emit(saveRequest(this.collection(), this.current() ?? item, !this.saved()));
  }
}
