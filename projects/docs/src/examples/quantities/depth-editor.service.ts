import { Injectable, signal } from "@angular/core";

@Injectable()
export class DepthEditorService {
  readonly saved = signal(1.25);
  readonly limit = signal(2);

  /** Stands in for a limit that changes on the server while someone types. */
  async changeLimit() {
    await new Promise((done) => setTimeout(done, 800));
    this.limit.update((limit) => (limit === 2 ? 1 : 2));
  }
}
