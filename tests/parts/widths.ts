import { JsyListDetails } from "@24vlh/jsy-angular/data";
import { JsyInspection, type JsyInspectionSnapshot } from "@24vlh/jsy-angular/operations";
import { Component, signal } from "@angular/core";

const finding = (id: string) => ({
  id,
  label: `Seal ${id}`,
  status: { label: "Intact", tone: "positive" as const },
  detail: `Seal ${id} was checked`,
});

/** Two lists with details inside each other, and the list of findings. */
@Component({
  selector: "parts-widths",
  imports: [JsyInspection, JsyListDetails],
  template: `
    <h1>Widths</h1>
    <jsy-list-details class="outer" listLabel="Boats" detailLabel="Chosen boat" keepAs="parts-boats" exact hideable
      [widths]="{ min: 20, max: 60, usual: 30 }" [(width)]="width" (widthChange)="changes.set(changes() + 1)"
      [(listHidden)]="alone">
      <ul class="jsy-collection">
        @for (boat of ["Skua", "Tern", "Gull"]; track boat) {
          <li class="jsy-collection__row">
            <button type="button" class="jsy-collection__item" [id]="boat" [attr.aria-current]="boat === 'Tern' || null">{{ boat }}</button>
          </li>
        }
      </ul>
      <ng-container jsyDetail>
        <jsy-list-details class="inner" listLabel="Trips" detailLabel="Chosen trip">
          <button type="button" id="trip">Trip to the pier</button>
          <p jsyDetail>Left at noon</p>
        </jsy-list-details>
      </ng-container>
    </jsy-list-details>
    <button type="button" id="alone" (click)="alone.set(true)">Only the boat</button>
    <output>{{ width() ?? "usual" }} after {{ changes() }}</output>
    <section id="seals"><jsy-inspection exact keepAs="parts-seals" [snapshot]="seals"/></section>
  `,
})
export class Widths {
  readonly width = signal<number | null>(null);
  readonly changes = signal(0);
  readonly alone = signal(false);
  readonly seals: JsyInspectionSnapshot = {
    documentId: "seals",
    revision: "1",
    title: "Seals of the boat",
    report: {
      documentId: "seals",
      revision: "1",
      attemptId: "a",
      conclusion: { label: "All intact", tone: "positive" },
      findings: ["one", "two", "three"].map(finding),
    },
  };
}
