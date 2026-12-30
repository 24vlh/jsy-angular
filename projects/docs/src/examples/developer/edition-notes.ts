import { JsyDeveloper, type JsyDeveloperView } from "@24vlh/jsy-angular/developer";
import { Location } from "@angular/common";
import { Component, inject, signal } from "@angular/core";

@Component({
  selector: "edition-notes",
  imports: [JsyDeveloper],
  template: `
    <jsy-developer [views]="editions" [(activeId)]="edition" [labels]="{ views: 'Editions' }">
      <h3 class="jsy-developer__title">Recorder software</h3>
      @if (edition() === "new") {
        <p>Version 2 writes a reading every 15 minutes. That is 96 readings a day.</p>
      } @else {
        <p>Version 1 wrote a reading every 30 minutes. That is 48 readings a day.</p>
      }
    </jsy-developer>
  `,
})
export class EditionNotes {
  private readonly location = inject(Location);
  // The address names the version, so its link also works in a new tab.
  readonly edition = signal(this.location.path().includes("edition=1") ? "old" : "new");
  readonly editions: readonly JsyDeveloperView[] = [
    { id: "new", label: "Version 2", href: this.address(2) },
    { id: "old", label: "Version 1", href: this.address(1) },
  ];

  private address(edition: number) {
    const [page] = this.location.path().split("?");
    return this.location.prepareExternalUrl(`${page}?edition=${edition}`);
  }
}
