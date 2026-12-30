import { JsyLoadMore } from "@24vlh/jsy-angular/find";
import { Component, inject } from "@angular/core";
import { HarbourDays } from "./harbour-log.service";

@Component({
  selector: "harbour-log",
  imports: [JsyLoadMore],
  providers: [HarbourDays],
  templateUrl: "./harbour-log.component.html",
})
export class HarbourLog {
  readonly source = inject(HarbourDays);
  readonly labels = {
    more: "Show two earlier days",
    count: (shown: number, total: number) => `${shown} of ${total} days`,
    added: (added: number) => (added === 1 ? "1 more day" : `${added} more days`),
  };
}
