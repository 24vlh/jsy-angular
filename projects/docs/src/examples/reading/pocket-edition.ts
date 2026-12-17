import { JsyButton } from "@24vlh/jsy-angular";
import { JsyReading, type JsyReadingLabels, JsyReadingSection } from "@24vlh/jsy-angular/content";
import { Component, signal } from "@angular/core";

@Component({
  selector: "pocket-edition",
  imports: [JsyButton, JsyReading, JsyReadingSection],
  template: `
    <article jsyReading="colour" [labels]="labels" [savedId]="place()"
      (placeRequested)="place.set($event.sectionId)">
      <div jsyReadingHeader class="jsy-document__header">
        <label class="jsy-choice">
          <input #toggle class="jsy-checkbox" type="checkbox" [checked]="short()"
            (change)="short.set(!short())"/> Pocket edition
        </label>
        @if (short() && place() === "ink-test") {
          <div class="jsy-cluster" role="status">
            Ink test is only in the full edition.
            <button type="button" jsyButton (click)="showFull(toggle)">Show full edition</button>
          </div>
        }
      </div>
      <ng-template jsyReadingSection="paper" heading="Paper colour">
        <p>Compare the edges of two sheets in daylight. A cream sheet gives the pale areas of a print a warmer tone.</p>
      </ng-template>
      @if (!short()) {
        <ng-template jsyReadingSection="ink-test" heading="Ink test">
          <p>Print the same grey strip on both sheets. Let the strips dry before you compare them.</p>
        </ng-template>
      }
    </article>
  `,
})
export class PocketEdition {
  readonly short = signal(false);
  readonly place = signal<string | null>("ink-test");
  readonly labels: JsyReadingLabels = {
    contents: "Choosing paper",
    back: "Contents",
    position: (n, total) => `Part ${n} of ${total}`,
    save: "Save place",
    resume: "Resume",
    read: "Read",
    progress: (n) => `${n} read`,
  };

  showFull(toggle: HTMLInputElement) {
    this.short.set(false);
    toggle.focus();
  }
}
