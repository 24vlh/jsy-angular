import {
  injectRetry,
  JsyButton,
  JsyConnection,
  JsyConnectionStatus,
  JsyTime,
} from "@24vlh/jsy-angular";
import { Component, DestroyRef, inject, signal } from "@angular/core";

@Component({
  selector: "station-link",
  imports: [JsyButton, JsyConnectionStatus, JsyTime],
  templateUrl: "./station-link.component.html",
})
export class StationLink {
  private readonly connection = inject(JsyConnection);
  readonly answers = signal(true);
  readonly answered = signal(Date.now());
  readonly retry = injectRetry(() => this.ask(), { first: 3000, longest: 30_000 });

  constructor() {
    // The rest of the application is not cut off when this example goes.
    inject(DestroyRef).onDestroy(() => this.connection.report(true));
  }

  /** Stands for your request. */
  private async ask() {
    await new Promise((done) => setTimeout(done, 500));
    if (!this.answers()) {
      this.connection.report(false);
      throw new Error("The station is silent.");
    }
    this.answered.set(Date.now());
  }
}
