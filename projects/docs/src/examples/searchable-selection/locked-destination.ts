import { JsyButton } from "@24vlh/jsy-angular";
import { JsySearchSelect } from "@24vlh/jsy-angular/forms";
import { Component, signal } from "@angular/core";

@Component({
  selector: "locked-destination",
  imports: [JsyButton, JsySearchSelect],
  template: `
    <div class="jsy-stack">
      <jsy-search-select label="Destination" [disabled]="locked()" [options]="folders"
        [(value)]="folder" />
      <button jsyButton type="button" (click)="locked.set(!locked())">{{ locked() ? "Unlock" : "Lock" }}</button>
    </div>
  `,
})
export class LockedDestination {
  readonly locked = signal(true);
  readonly folders = [
    { id: "local", label: "Local archive" },
    { id: "shared", label: "Shared archive" },
  ];
  readonly folder = signal<string | null>("local");
}
