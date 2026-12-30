import { JsyButton, JsyNotify } from "@24vlh/jsy-angular";
import { JsyPanelLayout, JsySidePanel } from "@24vlh/jsy-angular/data";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import {
  injectJobs,
  type JsyJob,
  JsyJobList,
  JsyJobRow,
  JsyJobStop,
  JsyJobView,
} from "@24vlh/jsy-angular/operations";
import { Component, computed, inject, signal } from "@angular/core";
import { type CopyLine, CopyServer } from "./copy-server";

@Component({
  selector: "station-copies",
  imports: [
    JsyButton,
    JsyField,
    JsyFieldControl,
    JsyJobList,
    JsyJobRow,
    JsyJobStop,
    JsyJobView,
    JsyPanelLayout,
    JsySidePanel,
  ],
  templateUrl: "./station-copies.component.html",
})
export class StationCopies {
  readonly stations = ["North basin", "Outer pier", "South quay"];
  readonly line = signal<CopyLine>("good");
  readonly open = signal<string | null>(null);
  readonly job = computed(() => this.jobs.find(this.open() ?? ""));

  private readonly notify = inject(JsyNotify);
  private readonly server = new CopyServer("guide-station-copies");
  readonly jobs = injectJobs({
    load: () => this.ask(() => this.server.list()),
    answerWithin: 3000,
    // The page may be somewhere else by then.
    ended: (job) => this.tell(job),
  });

  readonly stop = (job: JsyJob) => this.ask(() => this.server.stop(job));
  readonly again = (job: JsyJob) => this.start(job.records?.[0] ?? "");

  async copy(station: string) {
    try {
      await this.start(station);
    } catch {
      this.notify.show({
        title: "The server does not answer. Nothing was started.",
        tone: "error",
      });
    }
  }

  private async start(station: string) {
    this.jobs.take(await this.ask(() => this.server.start(station, this.line())));
  }

  /** A server that is silent does not hear any request. */
  private async ask<T>(request: () => Promise<T>) {
    if (this.line() === "silent") throw new TypeError("Failed to fetch");
    return request();
  }

  private tell({ state, title, result, records = [] }: JsyJob) {
    if (this.open() === records[0] || state === "stopped") return;
    this.notify.show({
      title: result ?? title,
      tone: state === "done" ? "success" : "error",
      action: { label: "Show it", run: () => this.open.set(records[0]) },
    });
  }
}
