import { Injectable, signal } from "@angular/core";

@Injectable()
export class LogWorkspaceService {
  readonly records = [
    { label: "Basin log", id: "B12", gauge: "North gauge", time: "08:15", level: "1.4 m" },
    { label: "Basin log", id: "B24", gauge: "South gauge", time: "08:25", level: "1.6 m" },
    { label: "Pier survey", id: "P08", gauge: "East gauge", time: "08:40", level: "1.8 m" },
    { label: "Reef survey", id: "R19", gauge: "Outer gauge", time: "09:10", level: "2.2 m" },
  ];
  readonly active = signal(this.records[0]);
}
