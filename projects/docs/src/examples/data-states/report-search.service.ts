import { Injectable, signal } from "@angular/core";

export interface Answer {
  /** What the reports were found for. After a failure they may answer an earlier query. */
  readonly query: string;
  readonly reports: readonly string[];
}

/** The shape of an error from HttpClient. resourceState() reads its status. */
class Refusal extends Error {
  readonly status = 403;
}

const reports = [
  "North basin, October",
  "North basin, November",
  "Outer pier, November",
  "South quay, December",
];

/** Stands for your server. */
@Injectable()
export class ReportService {
  readonly server = signal("answers");

  async find(query: string, stop: AbortSignal): Promise<Answer> {
    await new Promise<void>((done, fail) => {
      const timer = setTimeout(done, 700);
      stop.addEventListener("abort", () => {
        clearTimeout(timer);
        fail(stop.reason);
      });
    });
    if (this.server() === "fails") throw new Error("The server did not answer.");
    if (this.server() === "refuses") throw new Refusal("No access.");
    const words = query.toLowerCase();
    return { query, reports: reports.filter((name) => name.toLowerCase().includes(words)) };
  }
}
