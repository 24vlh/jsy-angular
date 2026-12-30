import { whenAllowed } from "@24vlh/jsy-angular/consent";
import { Injectable, signal } from "@angular/core";

/** Stands for the statistics of your site. Nothing here runs before someone allows it. */
@Injectable()
export class VisitCounter {
  readonly visits = signal(0);

  constructor() {
    whenAllowed("visits", () => {
      // Load the script of your statistics here.
      this.visits.set(214);
      // Stop it and delete what it stored, because the reader refused later.
      return () => this.visits.set(0);
    });
  }
}
