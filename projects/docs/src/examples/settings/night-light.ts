import { JsySetting, JsySettingControl, setting } from "@24vlh/jsy-angular/forms";
import { Component, signal } from "@angular/core";

@Component({
  selector: "night-light",
  imports: [JsySetting, JsySettingControl],
  template: `
    <div class="jsy-settings">
      <label jsySetting="Night light" hint="Lights the pier until sunrise.">
        <span class="jsy-switch"><input type="checkbox" role="switch" [jsySettingControl]="light"></span>
      </label>
    </div>
  `,
})
export class NightLight {
  /** Stands for what your server says. */
  readonly station = signal({ light: false });

  readonly light = setting({
    value: () => this.station().light,
    save: (on) => this.send(on),
  });

  /** Stands for your request. Throw an error to refuse. */
  private async send(light: boolean) {
    await new Promise((done) => setTimeout(done, 900));
    this.station.set({ light });
  }
}
