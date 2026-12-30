import { JsyButton } from "@24vlh/jsy-angular";
import { injectJobs, type JsyJob, JsyJobNext, JsyJobView } from "@24vlh/jsy-angular/operations";
import { Component } from "@angular/core";
import { CopyServer } from "./copy-server";

@Component({
  selector: "pier-copy",
  imports: [JsyButton, JsyJobNext, JsyJobView],
  host: { class: "jsy-stack" },
  template: `
    @if (jobs.find("Outer pier"); as job) {
      <jsy-job-view [job]="job" [stop]="stop" [retry]="copy">
        @if (job.state === "done") {
          <button jsyButton jsyJobNext type="button" (click)="copy()">Copy again</button>
        }
      </jsy-job-view>
    } @else if (jobs.ready()) {
      <p>Outer pier has no copy yet.</p>
      <div><button jsyButton type="button" variant="primary" (click)="copy()">Copy the readings</button></div>
    }
  `,
})
export class PierCopy {
  private readonly server = new CopyServer("guide-pier-copy");
  readonly jobs = injectJobs({ load: () => this.server.list() });

  readonly copy = async () => this.jobs.take(await this.server.start("Outer pier", "good"));
  readonly stop = (job: JsyJob) => this.server.stop(job);
}
