import { JsyButton } from "@24vlh/jsy-angular";
import { JsyRecoveryCodes } from "@24vlh/jsy-angular/sign-in";
import { Component, signal, viewChild } from "@angular/core";
import { RouterLink } from "@angular/router";

@Component({
  selector: "parts-recovery",
  imports: [JsyButton, JsyRecoveryCodes, RouterLink],
  template: `
    <h1>Recovery</h1>
    <p>The harbour master sees this page.</p>
    <a routerLink="/far">Go far</a>
    @if (codes().length) {
      <jsy-recovery-codes application="Harbour desk" [codes]="codes()" [(kept)]="kept"/>
    }
    <p id="kept">{{ kept() }}</p>
    <button jsyButton type="button" id="new" (click)="codes.set(['third-anchor', 'fourth-anchor'])">Make new ones</button>
  `,
})
export class Recovery {
  readonly codes = signal<readonly string[]>([]);
  readonly kept = signal(false);
  private readonly shown = viewChild(JsyRecoveryCodes);

  constructor() {
    // As from a server. No prerendered page may hold a code.
    if (typeof window !== "undefined")
      setTimeout(() => this.codes.set(["first-anchor", "second-anchor"]));
  }

  canLeave() {
    return this.shown()?.canLeave() ?? true;
  }
}
