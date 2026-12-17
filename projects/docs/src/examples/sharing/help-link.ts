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
          <jsy-sharing resourceId="keys" controlId="help-address" [destinations]="links"
            [labels]="labels" (copyRequested)="$event.complete('denied')"/>
        }
      </div>
    </dialog>
  `,
})
export class HelpLink {
  readonly open = signal(false);
  readonly links = [
    {
      id: "keys",
      label: "Shortcuts",
      title: "Keyboard shortcuts",
      address: "https://example.org/help/keyboard",
    },
  ];
  readonly labels = {
    scope: "Link to",
    address: "Public address",
    unavailable: "This link is unavailable.",
    copy: "Copy link",
    copying: "Copying…",
    copied: "Link copied.",
    manual: "Automatic copying is blocked. Use Ctrl+C, ⌘C or the device’s Copy command.",
    share: "Share",
    sharing: "Waiting for your device…",
    handedOff: "Your device accepted the request.",
    failed: "Sharing is unavailable. Try Copy link.",
  };
}
