import { APP_ID, Injectable, inject } from "@angular/core";

/** Counts per application, so a page from the server and the browser give the same IDs. */
@Injectable({ providedIn: "root" })
class IdSequence {
  private readonly app = inject(APP_ID);
  private last = 0;

  next(part: string) {
    this.last += 1;
    return `jsy-${this.app}-${part}-${this.last}`;
  }
}

/** An ID for a control whose host gives none. */
export function uniqueId(part: string) {
  return inject(IdSequence).next(part);
}
