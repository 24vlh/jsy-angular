import { JsyButton, JsyIcon } from "@24vlh/jsy-angular";
import core from "@24vlh/jsy-css/icons/core.json";
import { Component, signal } from "@angular/core";

@Component({
  selector: "pin-panel",
  imports: [JsyIcon, JsyButton],
  template: `
    <div class="jsy-cluster">
      <button jsyButton type="button" variant="ink"
        [attr.aria-pressed]="pinned()" (click)="toggle()">
        <svg [jsyIcon]="icons.pin" context="saas"></svg>
        Pin panel
      </button>
      <output>{{ pinned() ? "Pinned to dashboard" : "Unpinned" }}</output>
    </div>
  `,
})
export class PinPanel {
  readonly icons = core;
  readonly pinned = signal(false);

  toggle() {
    this.pinned.update((value) => !value);
  }
}
