import { JsyButton } from "@24vlh/jsy-angular";
import {
  injectJobs,
  type JsyJob,
  JsyJobList,
  JsyJobNext,
  JsyJobRow,
  JsyJobStop,
  JsyJobView,
} from "@24vlh/jsy-angular/operations";
import { Component, inject, signal } from "@angular/core";
import { ActivatedRoute } from "@angular/router";

/** The checks answer these addresses, so the job lives outside the page as on a real server. */
async function send(address: string, signal?: AbortSignal) {
  const answer = await fetch(address, { method: signal ? "GET" : "POST", signal });
  if (!answer.ok) throw new Error(`The server said ${answer.status}`);
  return answer.json();
}

@Component({
  selector: "parts-jobs",
  imports: [JsyButton, JsyJobList, JsyJobNext, JsyJobRow, JsyJobStop, JsyJobView],
  template: `
    <h1>Jobs</h1>
    <div id="header" class="jsy-cluster"><jsy-job-list [jobs]="jobs.all()" [stop]="stop"/></div>
    <button jsyButton type="button" id="start" [disabled]="jobs.isHeld('home-assistant')" (click)="start()">Install</button>
    <button jsyButton type="button" id="leave" (click)="open.set(!open())">Show the job</button>
    @if (open() && jobs.find("home-assistant"); as job) {
      <jsy-job-view [job]="job" [stop]="stop" [retry]="again">
        @if (job.state === "done") { <a jsyButton jsyJobNext href="/far">Open Home Assistant</a> }
      </jsy-job-view>
    }
    <div id="row" class="jsy-cluster">
      <div class="jsy-stack jsy-stack--tight jsy-grow" [jsyJobRow]="jobs.find('home-assistant')"><span>Not added</span></div>
      <jsy-job-stop short [job]="jobs.find('home-assistant')" [stop]="stop"/>
    </div>
    <span id="ended">{{ ended().join(" ") }}</span>
    <span id="known">{{ jobs.ready() ? "known" : "asking" }}</span>
  `,
})
export class Jobs {
  protected readonly open = signal(true);
  protected readonly ended = signal<readonly string[]>([]);
  protected readonly jobs = injectJobs({
    load: (signal) => send("/api/jobs", signal),
    every: 150,
    idle: 400,
    // Only a check without a connection asks for less. A busy computer needs the usual time.
    answerWithin: Number(inject(ActivatedRoute).snapshot.queryParamMap.get("within") ?? 10_000),
    ended: (job) => this.ended.update((ended) => [...ended, `${job.id}:${job.state}`]),
  });
  protected readonly stop = (job: JsyJob) => send(`/api/jobs/${job.id}/stop`);
  protected readonly again = async () => this.jobs.take(await send("/api/jobs/start"));

  protected start() {
    void this.again();
  }
}
