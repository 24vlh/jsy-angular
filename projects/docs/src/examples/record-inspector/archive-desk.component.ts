import { JsyButton, JsyDialog, JsyDialogTitle, JsySelection } from "@24vlh/jsy-angular";
import { JsyScopedSelection } from "@24vlh/jsy-angular/data";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { Component, computed, inject, signal } from "@angular/core";
import { ArchiveDeskService } from "./archive-desk.service";

@Component({
  selector: "archive-desk",
  imports: [JsyButton, JsyDialog, JsyDialogTitle, JsyField, JsyFieldControl, JsyScopedSelection],
  providers: [ArchiveDeskService],
  templateUrl: "./archive-desk.component.html",
})
export class ArchiveDesk {
  private readonly archive = inject(ArchiveDeskService);
  readonly query = signal("");
  readonly selection = signal(JsySelection.none);
  readonly activeId = signal<string | null>("B12");
  readonly reviewing = signal(false);
  readonly refreshing = signal(false);
  readonly message = signal("");

  readonly shown = computed(() => {
    const query = this.query().trim().toLowerCase();
    return this.archive
      .records()
      .filter((item) => `${item.label} ${item.id}`.toLowerCase().includes(query));
  });
  readonly inspected = computed(() =>
    this.archive.records().find((item) => item.id === this.activeId()),
  );
  readonly chosen = computed(() =>
    this.archive.records().filter((item) => this.selection().has(item.id)),
  );

  async refresh() {
    this.refreshing.set(true);
    const gone = await this.archive.refresh();
    this.refreshing.set(false);
    // A record that no longer exists cannot stay chosen.
    this.selection.update((selection) => selection.without(gone));
    this.message.set(`${gone.join(", ")} left the archive.`);
  }
}
