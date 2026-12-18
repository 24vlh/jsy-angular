import { JsyButton, JsyCommandMenu, JsyIcon } from "@24vlh/jsy-angular";
import core from "@24vlh/jsy-css/icons/core.json";
import { Component, inject } from "@angular/core";
import { StationCommandsService } from "./station-commands.service";

@Component({
  selector: "station-commands",
  imports: [JsyIcon, JsyButton, JsyCommandMenu],
  providers: [StationCommandsService],
  templateUrl: "./station-commands.component.html",
})
export class StationCommands {
  readonly icons = core;
  readonly store = inject(StationCommandsService);
}
