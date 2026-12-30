import { Injectable } from "@angular/core";

const TIDES: Readonly<Record<string, readonly (readonly [string, string])[]>> = {
  "2027-03": [
    ["2027-03-09", "Spring tide, 4.9 m"],
    ["2027-03-23", "Spring tide, 5.1 m"],
  ],
  "2027-04": [["2027-04-07", "Spring tide, 5.2 m. The quay is closed."]],
};

@Injectable()
export class TideMonthService {
  /** Replace the wait with a request, such as fetch(`/api/tides?month=${month}`, { signal }). */
  async month(month: string, signal: AbortSignal): Promise<ReadonlyMap<string, string>> {
    await new Promise((done) => setTimeout(done, 400));
    signal.throwIfAborted();
    return new Map(TIDES[month] ?? []);
  }
}
