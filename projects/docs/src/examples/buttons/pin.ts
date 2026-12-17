import { JsyButton } from "@24vlh/jsy-angular";
import { Component, signal } from "@angular/core";

@Component({
  selector: "pin-panel",
  imports: [JsyButton],
  template: `
    <div class="jsy-cluster">
      <button jsyButton type="button" variant="ink"
        [attr.aria-pressed]="pinned()" (click)="toggle()">
        <svg class="jsy-icon" aria-hidden="true" viewBox="0 0 24 24">
          <path d="M7 3h10l-2 2v5l4 4v1H5v-1l4-4V5ZM12 15v6"/>
        </svg>
        Pin panel
      </button>
      <output>{{ pinned() ? "Pinned to dashboard" : "Unpinned" }}</output>
    </div>
  `,
})
export class PinPanel {
  readonly pinned = signal(false);

  toggle() {
    this.pinned.update((value) => !value);
  }
}
