import { JsyButton } from "@24vlh/jsy-angular";
import { Component, computed, inject, signal } from "@angular/core";
import { ReadingListService } from "./reading-list.service";

@Component({
  selector: "reading-list",
  imports: [JsyButton],
  providers: [ReadingListService],
  templateUrl: "./reading-list.component.html",
})
export class ReadingList {
  private readonly list = inject(ReadingListService);
  private readonly articleId = "pier";
  readonly saved = computed(() => this.list.contains(this.articleId));
  readonly busy = this.list.busy;
  readonly locked = signal(false);

  toggle(event: Event) {
    event.preventDefault();
    if (!this.locked()) this.list.toggle(this.articleId);
  }
}
