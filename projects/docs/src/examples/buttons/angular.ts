import { JsyButton } from "@24vlh/jsy-angular";
import { Component, DestroyRef, inject, signal } from "@angular/core";

@Component({
  selector: "reading-list",
  imports: [JsyButton],
  templateUrl: "./angular.html",
})
export class ReadingList {
  readonly saved = signal(false);
  readonly busy = signal(false);
  readonly locked = signal(false);
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  toggle(event: Event) {
    event.preventDefault();
    if (this.busy() || this.locked()) return;
    this.busy.set(true);
    this.timer = setTimeout(() => {
      this.saved.update((added) => !added);
      this.busy.set(false);
    }, 850);
  }
}
