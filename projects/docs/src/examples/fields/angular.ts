import { JsyButton } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { Component, computed, DestroyRef, inject, signal } from "@angular/core";

@Component({
  selector: "report-fields",
  imports: [JsyButton, JsyField, JsyFieldControl],
  templateUrl: "./angular.html",
})
export class ReportFields {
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
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      for (const timer of this.timers) clearTimeout(timer);
    });
  }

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
    // Make the rejected reply slow enough to arrive after a newer check.
    const taken = value === "BAY-01";
    const timer = setTimeout(
      () => {
        this.timers.delete(timer);
        if (submitted !== this.revision) return;
        this.codeState.set(taken ? "taken" : "valid");
      },
      taken ? 1800 : 400,
    );
    this.timers.add(timer);
  }
}
