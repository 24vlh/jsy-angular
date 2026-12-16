import { JsyButton, JsyDialog } from "@24vlh/jsy-angular";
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

@Component({
  selector: "report-editor",
  imports: [JsyButton, JsyDialog, JsyField, JsyFieldControl],
  templateUrl: "./angular.html",
})
export class ReportEditor {
  readonly title = signal("Harbour observations");
  readonly draft = signal("");
  readonly opened = signal(false);
  readonly phase = signal<"editing" | "saving" | "failed" | "saved">("editing");
  readonly pending = computed(() => this.phase() === "saving");
  readonly dirty = computed(() => this.draft() !== this.title());
  readonly confirmDiscard = signal(false);
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>("field");
  private timer?: ReturnType<typeof setTimeout>;
  private attempts = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  edit() {
    this.draft.set(this.title());
    this.phase.set("editing");
    this.confirmDiscard.set(false);
    this.attempts = 0;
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

  save(event: Event) {
    event.preventDefault();
    const value = this.draft().trim();
    if (!this.opened() || this.pending() || !value || value === this.title()) return;
    this.confirmDiscard.set(false);
    this.phase.set("saving");
    this.field().nativeElement.focus();
    // Simulate one failed attempt per edit. Only this application decides when to commit.
    this.timer = setTimeout(() => {
      if (++this.attempts === 1) {
        this.phase.set("failed");
        return;
      }
      this.title.set(value);
      this.phase.set("saved");
      this.opened.set(false);
    }, 850);
  }
}
