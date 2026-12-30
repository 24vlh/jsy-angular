import { JsyButton, JsyDialog } from "@24vlh/jsy-angular";
import { JsySharing } from "@24vlh/jsy-angular/content";
import { Component, signal } from "@angular/core";

@Component({
  selector: "help-link",
  imports: [JsyButton, JsyDialog, JsySharing],
  template: `
    <div class="jsy-stack">
      <strong>Keyboard shortcuts</strong>
      <p>Open the help topic on another device.</p>
      <div>
        <button #opener type="button" jsyButton aria-haspopup="dialog"
          (click)="open.set(true)">Get help link</button>
      </div>
      @if (copied()) { <p role="status">Paste the link on your other device.</p> }
    </div>
    <dialog jsyDialog #panel="jsyDialog" [opened]="open()" titleId="help-heading"
      [initialFocus]="close" [returnTarget]="opener" (closeRequested)="open.set(false)"
      class="jsy-dialog--scroll">
      <header class="jsy-dialog__header">
        <h2 id="help-heading" class="jsy-dialog__title">Help link</h2>
        <button #close type="button" jsyButton (click)="panel.requestClose()">Close</button>
      </header>
      <div class="jsy-dialog__body">
        @if (open()) {
          <jsy-sharing address="https://example.org/help/keyboard" heading="Keyboard shortcuts"
            (copied)="copied.set(true)"/>
        }
      </div>
    </dialog>
  `,
})
export class HelpLink {
  readonly open = signal(false);
  readonly copied = signal(false);
}
