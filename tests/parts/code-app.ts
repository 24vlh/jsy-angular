import { JsyCodeApp, type JsyCodeAppProblem } from "@24vlh/jsy-angular/sign-in";
import { Component, signal } from "@angular/core";

const drawing = (colour: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><path fill="${colour}" d="M0 0h8v8H0z"/></svg>`)}`;
const KEYS = {
  first: { key: "anch orab cdef gh", picture: drawing("black") },
  second: { key: "buoyabcdefgh", picture: drawing("navy") },
};

/** The server of this page finds 111 111 wrong, no longer waits after 222 222 and takes the rest. */
@Component({
  selector: "parts-code-app",
  imports: [JsyCodeApp],
  template: `
    <h1>Codes</h1>
    <form (submit)="send($event)">
      @if (setup(); as it) {
        <jsy-code-app [key]="it.key" [picture]="it.picture" [link]="'otpauth://totp/Harbour?secret=' + it.key.replaceAll(' ', '')"
          [problem]="problem()" [busy]="busy()" [(code)]="code" (newKeyRequested)="renew()"/>
      }
    </form>
    <p id="code">{{ code() }}</p>
    <p id="sent">{{ sent().join(" ") }}</p>
    <button type="button" id="broken" (click)="lose()">Lose the picture</button>
  `,
})
export class CodeApp {
  readonly setup = signal<{ readonly key: string; readonly picture: string } | null>(null);
  readonly code = signal("");
  readonly sent = signal<readonly string[]>([]);
  readonly busy = signal(false);
  readonly problem = signal<JsyCodeAppProblem | null>(null);

  constructor() {
    // As from a server. No prerendered page may hold a key.
    if (typeof window !== "undefined") setTimeout(() => this.setup.set(KEYS.first));
  }

  send(event: Event) {
    event.preventDefault();
    const code = this.code();
    this.sent.update((all) => [...all, code]);
    this.problem.set(code === "111111" ? "wrong" : code === "222222" ? "expired" : null);
  }

  renew() {
    this.busy.set(true);
    setTimeout(() => {
      this.setup.set(KEYS.second);
      this.problem.set(null);
      this.busy.set(false);
    }, 60);
  }

  lose() {
    this.setup.update((it) => it && { ...it, picture: "data:image/png;base64,AAAA" });
  }
}
