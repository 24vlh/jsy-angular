import { JsyButton } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { Component, computed, inject, signal } from "@angular/core";
import { ReportFieldsService } from "./report-fields.service";

@Component({
  selector: "report-fields",
  imports: [JsyButton, JsyField, JsyFieldControl],
  providers: [ReportFieldsService],
  templateUrl: "./report-fields.component.html",
})
export class ReportFields {
  private readonly store = inject(ReportFieldsService);
  readonly titleState = signal<"idle" | "valid" | "invalid">("idle");
  readonly codeState = signal<"idle" | "empty" | "pending" | "taken" | "valid">("idle");
  readonly codeError = computed(() => {
    switch (this.codeState()) {
      case "empty":
        return "Enter a report code.";
      case "taken":
        return "This code is already in use.";
      default:
        return null;
    }
  });

  private revision = 0;
  checkTitle(event: Event, field: HTMLInputElement) {
    event.preventDefault();
    const valid = field.value.trim().length >= 3;
    this.titleState.set(valid ? "valid" : "invalid");
    if (!valid) field.focus();
  }

  invalidate() {
    this.revision++;
    this.codeState.set("idle");
  }

  checkCode(event: Event, field: HTMLInputElement) {
    event.preventDefault();
    if (this.codeState() === "pending") return;
    const value = field.value.trim().toUpperCase();
    if (!value) {
      this.codeState.set("empty");
      field.focus();
      return;
    }
    const submitted = ++this.revision;
    this.codeState.set("pending");
    this.store.check(value, (taken) => {
      if (submitted !== this.revision) return;
      this.codeState.set(taken ? "taken" : "valid");
    });
  }
}
