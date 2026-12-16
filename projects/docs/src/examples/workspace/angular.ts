import { JsyButton } from "@24vlh/jsy-angular";
import { JsyWorkspace } from "@24vlh/jsy-angular/operations";
import {
  afterNextRender,
  Component,
  type ElementRef,
  Injector,
  inject,
  signal,
  viewChildren,
} from "@angular/core";

@Component({
  selector: "log-workspace",
  imports: [JsyButton, JsyWorkspace],
  templateUrl: "./angular.html",
})
export class LogWorkspace {
  readonly listId = signal("coast-logs");
  readonly records = [
    { label: "Basin log", id: "B12", gauge: "North gauge", time: "08:15", level: "1.4 m" },
    { label: "Basin log", id: "B24", gauge: "South gauge", time: "08:25", level: "1.6 m" },
    { label: "Pier survey", id: "P08", gauge: "East gauge", time: "08:40", level: "1.8 m" },
    { label: "Reef survey", id: "R19", gauge: "Outer gauge", time: "09:10", level: "2.2 m" },
  ];
  readonly active = signal(this.records[0]);
  readonly limits = { min: 28, max: 60 };
  readonly initial = 36;
  readonly width = signal(this.initial);
  readonly hidden = signal(false);
  private readonly injector = inject(Injector);
  private readonly items = viewChildren<ElementRef<HTMLButtonElement>>("item");

  inspect(record: (typeof this.records)[number], heading: HTMLElement) {
    this.active.set(record);
    afterNextRender(() => heading.focus(), { injector: this.injector });
  }

  returnToList() {
    this.hidden.set(false);
    afterNextRender(() => this.items()[this.records.indexOf(this.active())].nativeElement.focus(), {
      injector: this.injector,
    });
  }
}
