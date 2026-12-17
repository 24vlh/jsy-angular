import { JsyButton } from "@24vlh/jsy-angular";
import { Component, signal } from "@angular/core";

@Component({
  selector: "archive-drafts",
  imports: [JsyButton],
  template: `
    <div class="jsy-stack">
      <strong>Draft reports</strong>
      @for (draft of drafts; track draft) {
        @if (!archived().includes(draft)) {
          <label class="jsy-choice">
            <input #box class="jsy-checkbox" type="checkbox"
              [checked]="selected().includes(draft)"
              (change)="select(draft, box.checked)">
            {{ draft }}
          </label>
        }
      }
      <div class="jsy-cluster">
        <button jsyButton type="button" variant="negative"
          [disabled]="!selected().length" (click)="archive()">
          Archive selected ({{selected().length}})
        </button>
        <button jsyButton type="button" [disabled]="!archived().length"
          (click)="archived.set([])">Restore all</button>
      </div>
      <output>{{archived().length}} of {{drafts.length}} archived</output>
    </div>
  `,
})
export class ArchiveDrafts {
  readonly drafts = ["Morning readings", "Sensor checks", "Shift notes"];
  readonly selected = signal<string[]>([]);
  readonly archived = signal<string[]>([]);

  select(name: string, checked: boolean) {
    this.selected.update((ids) => (checked ? [...ids, name] : ids.filter((id) => id !== name)));
  }

  archive() {
    this.archived.update((ids) => [...ids, ...this.selected()]);
    this.selected.set([]);
  }
}
