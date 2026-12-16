import { JsyButton } from "@24vlh/jsy-angular";
import { Component, signal } from "@angular/core";

@Component({
  selector: "title-check",
  imports: [JsyButton],
  templateUrl: "./angular.html",
})
export class TitleCheck {
  readonly result = signal<"idle" | "valid" | "invalid">("idle");

  check(event: Event, field: HTMLInputElement) {
    event.preventDefault();
    const valid = field.value.trim().length >= 3;
    this.result.set(valid ? "valid" : "invalid");
    if (!valid) field.focus();
  }
}
