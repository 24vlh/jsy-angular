import { JsyLiveEvent, JsyLiveLabel, type JsyLiveState } from "@24vlh/jsy-angular/people";
import { Component, inject } from "@angular/core";
import { ProgrammeService } from "./harbour-programme.service";

@Component({
  selector: "harbour-programme",
  imports: [JsyLiveEvent, JsyLiveLabel],
  providers: [ProgrammeService],
  templateUrl: "./harbour-programme.component.html",
})
export class HarbourProgramme {
  readonly programme = inject(ProgrammeService);

  show(moment: string) {
    this.programme.moment.set(moment as JsyLiveState);
  }
}
