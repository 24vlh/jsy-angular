import { JsyOneTimeCode } from "@24vlh/jsy-angular/sign-in";
import { Component, signal } from "@angular/core";

@Component({
  selector: "gate-code",
  imports: [JsyOneTimeCode],
  template: `
    <jsy-one-time-code label="Code of the gate" hint="Four digits. Try 24 68." length="4"
      [error]="wrong()" [(value)]="code" (completed)="check($event)"/>
    <output>{{ open() ? "The gate is open" : "The gate is closed" }}</output>
  `,
})
export class GateCode {
  readonly code = signal("");
  readonly open = signal(false);
  readonly wrong = signal<string | null>(null);

  check(code: string) {
    this.open.set(code === "2468");
    this.wrong.set(this.open() ? null : "The gate does not know this code.");
  }
}
