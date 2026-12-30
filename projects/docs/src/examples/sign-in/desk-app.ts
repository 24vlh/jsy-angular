import { JsyCodeApp, type JsyCodeAppProblem } from "@24vlh/jsy-angular/sign-in";
import { Component, signal } from "@angular/core";
import { DESK_APP_PICTURE } from "./desk-app-picture";

/** Your server makes this for one person, once, and forgets it when nobody finishes. */
const SETUP = {
  key: "JBSWY3DPEHPK3PXP",
  link: "otpauth://totp/Harbour?secret=JBSWY3DPEHPK3PXP",
  picture: DESK_APP_PICTURE,
};

@Component({
  selector: "desk-app",
  imports: [JsyCodeApp],
  template: `
    @if (connected()) {
      <p role="status">The app is connected.</p>
    } @else {
      <form (submit)="check($event)">
        <jsy-code-app [key]="setup.key" [link]="setup.link" [picture]="setup.picture"
          [problem]="problem()" [(code)]="code" (newKeyRequested)="problem.set(null)"/>
      </form>
    }
  `,
})
export class DeskApp {
  readonly setup = SETUP;
  readonly code = signal("");
  readonly problem = signal<JsyCodeAppProblem | null>(null);
  readonly connected = signal(false);

  check(event: Event) {
    event.preventDefault();
    // Your server compares the code with the key, and after "expired" it makes another key.
    // Here 246 810 fits and 000 000 comes too late.
    if (this.code() === "246810") this.connected.set(true);
    else this.problem.set(this.code() === "000000" ? "expired" : "wrong");
  }
}
