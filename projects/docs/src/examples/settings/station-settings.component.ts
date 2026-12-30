import { JsyIcon } from "@24vlh/jsy-angular";
import { JsySetting, JsySettingControl, setting } from "@24vlh/jsy-angular/forms";
import { arrowRightIcon } from "@24vlh/jsy-css/icons/core.js";
import { Component, inject } from "@angular/core";
import { RouterLink } from "@angular/router";
import { Station } from "./station-settings.service";

@Component({
  selector: "station-settings",
  imports: [JsyIcon, JsySetting, JsySettingControl, RouterLink],
  providers: [Station],
  templateUrl: "./station-settings.component.html",
})
export class StationSettings {
  private readonly station = inject(Station);
  protected readonly state = this.station.state;
  protected readonly arrow = arrowRightIcon;
  protected readonly pauses = [5, 15, 60];

  protected readonly heater = setting({
    value: () => this.state().heater,
    save: (heater) => this.station.change({ heater }),
  });
  protected readonly camera = setting({
    value: () => this.state().camera,
    save: (camera) => this.station.change({ camera }),
  });
  protected readonly horn = setting({
    value: () => this.state().horn,
    save: (horn) => this.station.change({ horn }),
    patience: 4000,
  });
  protected readonly boats = setting({
    value: () => this.state().boats,
    save: (boats) => this.station.change({ boats }),
  });
  protected readonly minutes = setting({
    value: () => this.state().minutes,
    save: (minutes) => this.station.change({ minutes }),
  });
}
