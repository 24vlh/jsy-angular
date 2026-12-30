import { JsyButton, JsyDialog, JsyDialogTitle } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import {
  Component,
  computed,
  DestroyRef,
  type ElementRef,
  inject,
  signal,
  viewChild,
} from "@angular/core";

import { ReportEditorService } from "./report-editor.service";

@Component({
  selector: "report-editor",
  imports: [JsyButton, JsyDialog, JsyDialogTitle, JsyField, JsyFieldControl],
  providers: [ReportEditorService],
  templateUrl: "./report-editor.component.html",
})
export class ReportEditor {
  private readonly reports = inject(ReportEditorService);
  private readonly lifetime = inject(DestroyRef);
  readonly title = this.reports.title;
  readonly draft = signal("");
  readonly opened = signal(false);
  readonly phase = signal<"editing" | "saving" | "failed" | "saved">("editing");
  readonly pending = computed(() => this.phase() === "saving");
  readonly dirty = computed(() => this.draft() !== this.title());
  readonly confirmDiscard = signal(false);
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>("field");

  edit() {
    this.draft.set(this.title());
    this.phase.set("editing");
    this.confirmDiscard.set(false);
    this.opened.set(true);
  }

  change(value: string) {
    this.draft.set(value);
    this.confirmDiscard.set(false);
    this.phase.set("editing");
  }

  requestClose() {
    if (this.pending()) return;
    if (this.dirty()) {
      this.confirmDiscard.set(true);
      this.field().nativeElement.focus();
    } else {
      this.opened.set(false);
    }
  }

  async save(event: Event) {
    event.preventDefault();
    const value = this.draft().trim();
    if (!this.opened() || this.pending() || !value || value === this.title()) return;
    this.confirmDiscard.set(false);
    const retry = this.phase() === "failed";
    this.phase.set("saving");
    this.field().nativeElement.focus();
    try {
      await this.reports.save(value, retry);
      if (this.lifetime.destroyed) return;
      this.phase.set("saved");
      this.opened.set(false);
    } catch {
      if (!this.lifetime.destroyed) this.phase.set("failed");
    }
  }
}
