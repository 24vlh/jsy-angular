import { JsyButton } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl, keptChoice, keptFields } from "@24vlh/jsy-angular/forms";
import { Component, computed, signal } from "@angular/core";

@Component({
  selector: "radio-settings",
  imports: [JsyButton, JsyField, JsyFieldControl],
  template: `
    <div class="jsy-stack">
      <jsy-field label="Radio name">
        <input #name jsyFieldControl class="jsy-text-input" [value]="values().name"
          (input)="change({ name: name.value })">
      </jsy-field>
      <jsy-field label="Channel">
        <input #channel jsyFieldControl class="jsy-text-input" inputmode="numeric" [value]="values().channel"
          (input)="change({ channel: channel.value })">
      </jsy-field>
      <jsy-field label="Antenna">
        <select #antenna jsyFieldControl class="jsy-select" (change)="chosen.set(antenna.value)">
          @for (name of antennas(); track name) {
            <option [value]="name" [selected]="name === chosen()">{{ name }}</option>
          }
        </select>
      </jsy-field>
      <button jsyButton type="button" (click)="read()">Read the station again</button>
    </div>
  `,
})
export class RadioSettings {
  /** Stands for what your server answers. */
  readonly station = signal({ name: "North basin", channel: "12", antennas: ["Roof", "Mast"] });

  readonly values = keptFields(() => ({
    name: this.station().name,
    channel: this.station().channel,
  }));
  readonly antennas = computed(() => this.station().antennas);
  readonly chosen = keptChoice(this.antennas, ([first]) => first);

  change(part: Partial<{ name: string; channel: string }>) {
    this.values.update((values) => ({ ...values, ...part }));
  }

  read() {
    this.station.set({ name: "North pier", channel: "16", antennas: ["Roof", "Mast", "Quay"] });
  }
}
