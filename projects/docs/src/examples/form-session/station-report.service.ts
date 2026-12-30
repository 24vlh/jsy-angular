import { JsyConflict } from "@24vlh/jsy-angular/forms";
import { Injectable, signal } from "@angular/core";

export interface Report {
  readonly id: string;
  readonly title: string;
  readonly height: number | null;
  /** Your server raises this with every change. */
  readonly revision: number;
}

/** Stands for your server. */
@Injectable()
export class ReportStore {
  readonly names: Readonly<Record<string, string>> = { north: "North basin", pier: "Outer pier" };
  readonly ids = Object.keys(this.names);
  private readonly reports = signal<Readonly<Record<string, Report>>>({
    north: { id: "north", title: "Morning at the North basin", height: 3.6, revision: 1 },
    pier: { id: "pier", title: "Swell at the outer pier", height: 2.1, revision: 1 },
  });

  read(id: string) {
    return this.reports()[id];
  }

  async save(report: Report, seen: number) {
    await new Promise((done) => setTimeout(done, 700));
    const now = this.read(report.id);
    // The person has not seen this version yet, so it must not disappear.
    if (now.revision !== seen) throw new JsyConflict(now);
    return this.write({ ...report, revision: now.revision + 1 });
  }

  changeElsewhere(id: string) {
    const now = this.read(id);
    this.write({ ...now, title: `${now.title}, checked`, revision: now.revision + 1 });
  }

  private write(report: Report) {
    this.reports.update((all) => ({ ...all, [report.id]: report }));
    return report;
  }
}
