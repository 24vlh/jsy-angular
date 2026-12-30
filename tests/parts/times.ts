import { injectFormats, JsyTime, provideJsyFormats } from "@24vlh/jsy-angular";
import {
  JsyDateTime,
  JsyField,
  JsyFieldControl,
  kept,
  keptChoice,
  keptFields,
} from "@24vlh/jsy-angular/forms";
import { Component, computed, Injectable, inject, signal } from "@angular/core";

@Injectable()
export class Station {
  readonly formats = signal<{ timeZone?: string; temperature?: "celsius" | "fahrenheit" }>({
    timeZone: "Europe/Helsinki",
  });
}

@Component({
  selector: "parts-times",
  imports: [JsyDateTime, JsyField, JsyFieldControl, JsyTime],
  providers: [Station, provideJsyFormats(() => inject(Station).formats)],
  template: `
    <h1>Times</h1>
    <p id="backup">Backup <time show="calendar" [jsyTime]="backup"></time></p>
    <p id="own"><time show="moment" timeZone="UTC" [jsyTime]="backup"></time></p>
    <p id="none"><time [jsyTime]="null"></time></p>
    <p id="water">{{ formats.temperature(8.4) }}</p>
    <p id="unknown">{{ formats.size(null) }}</p>
    <jsy-date-time label="Start" [(value)]="start"/>
    <button type="button" id="move" (click)="station.formats.set({ timeZone: 'Pacific/Auckland', temperature: 'fahrenheit' })">Move</button>
    <button type="button" id="here" (click)="station.formats.set({ timeZone: here })">Here</button>
    <p id="count">{{ formats.count(2, words) }} · {{ formats.temperature(-0.3) }}</p>
    <hr>
    <jsy-field label="Name">
      <input #name class="jsy-text-input" jsyFieldControl [value]="values().name" (input)="change({ name: name.value })">
    </jsy-field>
    <jsy-field label="Channel">
      <input #channel class="jsy-text-input" jsyFieldControl [value]="values().channel" (input)="change({ channel: channel.value })">
    </jsy-field>
    <jsy-field label="Note">
      <input #note class="jsy-text-input" jsyFieldControl [value]="remark()" (input)="remark.set(note.value)">
    </jsy-field>
    <jsy-field label="Drive">
      <select #drive class="jsy-select" jsyFieldControl (change)="chosen.set(drive.value)">
        @for (key of drives(); track key) { <option [value]="key" [selected]="key === chosen()">{{ key }}</option> }
      </select>
    </jsy-field>
    <button type="button" id="again" (click)="again()">Read again</button>
    <button type="button" id="other" (click)="other()">Another station</button>
  `,
})
export class Times {
  readonly station = inject(Station);
  readonly formats = injectFormats();
  readonly here = Intl.DateTimeFormat().resolvedOptions().timeZone;
  readonly words = { one: "place to visit", other: "places to visit" };
  readonly backup = "2026-12-21T01:15:00Z";
  readonly start = signal<string | null>("2026-12-21T09:00");

  readonly record = signal({ id: 1, name: "North", channel: "12", note: "", drives: ["a", "b"] });
  private readonly subject = () => this.record().id;
  readonly values = keptFields(
    () => ({ name: this.record().name, channel: this.record().channel }),
    { subject: this.subject },
  );
  readonly remark = kept(() => this.record().note, { subject: this.subject });
  readonly drives = computed(() => this.record().drives);
  readonly chosen = keptChoice(this.drives, ([first]) => first);

  change(part: Partial<{ name: string; channel: string }>) {
    this.values.update((values) => ({ ...values, ...part }));
  }

  again() {
    this.record.set({ id: 1, name: "South", channel: "16", note: "Wet", drives: ["c", "b"] });
  }

  other() {
    this.record.set({ id: 2, name: "East", channel: "9", note: "Dry", drives: ["d"] });
  }
}
