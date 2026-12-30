import { Injectable } from "@angular/core";

@Injectable()
export class VisitEditorService {
  /** Stands in for a request. The slow answer for 12 June shows that a newer entry wins. */
  async free(arrival: string) {
    const full = arrival.startsWith("2027-06-12");
    await new Promise((done) => setTimeout(done, full ? 1800 : 400));
    return !full;
  }
}
