import { JsyButton, JsyDialog, JsyDialogTitle } from "@24vlh/jsy-angular";
import { JsyRecoveryCodes } from "@24vlh/jsy-angular/sign-in";
import { Component, signal, viewChild } from "@angular/core";

@Component({
  selector: "desk-codes",
  imports: [JsyButton, JsyDialog, JsyDialogTitle, JsyRecoveryCodes],
  template: `
    <button jsyButton type="button" (click)="make()">Make new recovery codes</button>
    <dialog jsyDialog class="jsy-dialog--compact" [opened]="!!codes().length" (closeRequested)="close()">
      <header class="jsy-dialog__header"><h2 jsyDialogTitle>Your new recovery codes</h2></header>
      <div class="jsy-dialog__body">
        @if (codes().length) {
          <jsy-recovery-codes application="Harbour desk" [codes]="codes()"/>
        }
      </div>
      <footer class="jsy-dialog__footer">
        <button jsyButton type="button" variant="primary" (click)="close()">Done</button>
      </footer>
    </dialog>
  `,
})
export class DeskCodes {
  readonly codes = signal<readonly string[]>([]);
  private readonly shown = viewChild(JsyRecoveryCodes);

  make() {
    // Your server makes them and keeps only what it needs to check one.
    this.codes.set(["f4kp-92xm", "w7rd-c3ht", "n8ye-65bq", "j2vu-m9sa"]);
  }

  async close() {
    if (await this.shown()?.canLeave()) this.codes.set([]);
  }
}
