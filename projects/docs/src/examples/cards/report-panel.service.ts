import { Injectable, signal } from "@angular/core";

@Injectable()
export class ReportPanelService {
  readonly saved = signal({ title: "Morning report", area: "Harbour", notes: "Calm water" });
  update(title: string, area: string, notes: string) {
    this.saved.set({ title, area, notes });
  }
}
