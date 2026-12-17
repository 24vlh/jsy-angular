import { JsyButton, JsyCommandMenu } from "@24vlh/jsy-angular";
import { Component, inject } from "@angular/core";
import { StationCommandsService } from "./station-commands.service";

@Component({
  selector: "station-commands",
  imports: [JsyButton, JsyCommandMenu],
  providers: [StationCommandsService],
  templateUrl: "./station-commands.component.html",
})
export class StationCommands {
  readonly store = inject(StationCommandsService);
}
