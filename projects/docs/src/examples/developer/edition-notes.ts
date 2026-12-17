import { JsyDeveloper, type JsyDeveloperView } from "@24vlh/jsy-angular/operations";
import { Location } from "@angular/common";
import { Component, inject, signal } from "@angular/core";

type Edition = "current" | "previous";

@Component({
  selector: "edition-notes",
  imports: [JsyDeveloper],
  template: `
    <jsy-developer navigationId="edition-index" [views]="editions" [activeId]="edition()"
      [labels]="{views:'Release notes', navigation:'Editions', browse:'Browse editions'}"
      (navigationRequested)="edition.set($event)">
      <h3 class="jsy-developer__title">Recorder firmware</h3>
      @if (edition() === "current") {
        <p>Version 2 records every 15 minutes. Allow space for 96 readings per station each day.</p>
      } @else {
        <p>Version 1 recorded every 30 minutes. Existing archives contain 48 readings per station each day.</p>
      }
    </jsy-developer>
  `,
})
export class EditionNotes {
  private readonly location = inject(Location);
  readonly edition = signal<Edition>(
    this.location.path(true).endsWith("#edition-1") ? "previous" : "current",
  );
  readonly editions: readonly JsyDeveloperView<Edition>[] = [
    { id: "current", label: "Version 2", href: this.address(2) },
    { id: "previous", label: "Version 1", href: this.address(1) },
  ];

  private address(version: number) {
    return this.location.prepareExternalUrl(`${this.location.path() || "/"}#edition-${version}`);
  }
}
