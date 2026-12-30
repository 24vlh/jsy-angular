import { JsySetting, JsySettingControl, setting } from "@24vlh/jsy-angular/forms";
import { Component, signal } from "@angular/core";

interface StationState {
  readonly id: number;
  readonly light: boolean;
  readonly boats: number;
  readonly pause: number;
  readonly name: string;
}

/** A station whose answers the checks give by hand. */
@Component({
  selector: "parts-settings",
  imports: [JsySetting, JsySettingControl],
  template: `
    <h1>Settings</h1>
    <div class="jsy-settings">
      <label jsySetting="Night light" hint="Lights the pier until sunrise.">
        <span class="jsy-switch"><input type="checkbox" role="switch" [jsySettingControl]="light"></span>
      </label>
      <div jsySetting="Boats" hint="From 1 to 8.">
        <input class="jsy-text-input" type="number" min="1" max="8" required [jsySettingControl]="boats">
      </div>
      <div jsySetting="Pause">
        <select class="jsy-select" [jsySettingControl]="pause">
          @for (minutes of pauses(); track minutes) { <option [value]="minutes">{{ minutes }} minutes</option> }
        </select>
      </div>
      <div jsySetting="Station name">
        <input class="jsy-text-input" [jsySettingControl]="name">
      </div>
      <div jsySetting="Key" [error]="error()">
        <input class="jsy-text-input" jsySettingControl value="own">
      </div>
    </div>
    <button type="button" id="accept" (click)="accept()">Accept</button>
    <button type="button" id="refuse" (click)="refuse('The harbour office keeps it off.')">Refuse</button>
    <button type="button" id="fail" (click)="refuse(null)">Fail</button>
    <button type="button" id="light" (click)="change({ light: true })">The light is on</button>
    <button type="button" id="rename" (click)="change({ name: 'South' })">Another name</button>
    <button type="button" id="other" (click)="change({ id: 2, name: 'East', light: false })">Another station</button>
    <button type="button" id="pauses" (click)="pauses.set([5, 15, 60])">The pauses arrive</button>
    <button type="button" id="error" (click)="error.set('The key is too short.')">Own message</button>
    <output id="sent">{{ sent() }}</output>
  `,
})
export class Settings {
  readonly station = signal<StationState>({
    id: 1,
    light: false,
    boats: 6,
    pause: 15,
    name: "North",
  });
  readonly pauses = signal<readonly number[]>([]);
  readonly error = signal<string | null>(null);
  readonly sent = signal("");
  private answers: { accept(): void; refuse(error: Error): void }[] = [];

  readonly light = this.one("light");
  readonly boats = this.one("boats");
  readonly pause = this.one("pause");
  readonly name = this.one("name");

  accept() {
    this.answers.shift()?.accept();
  }

  refuse(reason: string | null) {
    this.answers.shift()?.refuse(reason ? new Error(reason) : new TypeError("Failed to fetch"));
  }

  change(part: Partial<StationState>) {
    this.station.update((state) => ({ ...state, ...part }));
  }

  private one<Name extends "light" | "boats" | "pause" | "name">(name: Name) {
    return setting<StationState[Name]>({
      value: () => this.station()[name],
      subject: () => this.station().id,
      save: (wish) => {
        this.sent.update((sent) => `${sent} ${name}=${wish}`.trim());
        return new Promise<void>((accept, refuse) => {
          this.answers.push({ accept, refuse });
        });
      },
    });
  }
}
