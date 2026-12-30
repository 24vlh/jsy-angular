import { Component, computed, inject, input, linkedSignal } from "@angular/core";
import { JsyButton } from "../button";
import type { JsyJobLabels } from "../labels";
import { injectLinkFollower } from "../links";
import { JsyPopover } from "../popover";
import { Press } from "../press";
import { JsyJobRow } from "./job-row";
import { isActive, type JsyJob, jobResult, jobStateText, jobTone } from "./job-state";
import { JsyJobStop } from "./job-stop";
import type { JsyJobTask } from "./job-task";
import { SpokenJobs } from "./job-view";
import { injectJobWords } from "./job-words";
import { statusClass } from "./status";

/**
 * All jobs behind one button for the header, so the page stays free for other work. Without a job
 * nothing shows. The end of a job is said on every page.
 */
@Component({
  selector: "jsy-job-list",
  imports: [JsyButton, JsyJobRow, JsyJobStop, JsyPopover],
  template: `
    @if (shown().length) {
      <button jsyButton variant="quiet" [jsyPopover]="panel" [jsyPopoverLabel]="words().list"
        [attr.aria-label]="words().list + ': ' + summary().text">
        @if (summary().runs) { <span class="jsy-spinner" aria-hidden="true"></span> {{ summary().text }} }
        @else { <span [class]="summary().tone">{{ summary().text }}</span> }
      </button>
    }
    <ng-template #panel>
      <div class="jsy-stack" role="list" [attr.aria-label]="words().list">
        @for (job of shown(); track job.id) {
          <div class="jsy-stack jsy-stack--tight" role="listitem">
            <div class="jsy-cluster jsy-cluster--between">
              @if (job.href) { <a class="jsy-link" [href]="job.href" (click)="follow($event)">{{ job.title }}</a> }
              @else { <strong>{{ job.title }}</strong> }
              <jsy-job-stop short [job]="job" [stop]="stop()" [labels]="labels()"/>
            </div>
            <div class="jsy-stack jsy-stack--tight" [jsyJobRow]="job" [labels]="labels()">
              <span [class]="tone(job)">{{ ending(job) }}</span>
            </div>
          </div>
        }
      </div>
    </ng-template>
    <span class="jsy-sr-only" role="status">{{ news() }}</span>
  `,
})
export class JsyJobList {
  /** The jobs that run and those whose result still counts, for example all() of injectJobs(). */
  readonly jobs = input.required<readonly JsyJob[]>();
  readonly stop = input<JsyJobTask | null>(null);
  readonly labels = input<Partial<JsyJobLabels>>({});

  protected readonly words = injectJobWords(this.labels);
  protected readonly follow = injectLinkFollower();
  private readonly spoken = inject(SpokenJobs);
  // The button comes and goes in the header, where others stand beside it.
  protected readonly shown = inject(Press).steady(this.jobs);
  protected readonly summary = computed(() => {
    const running = this.shown().filter(isActive).length;
    // An end that needs the person counts more than a later one that went well.
    const ends = [...this.shown()].reverse();
    const last = ends.find((job) => ["negative", "warning"].includes(jobTone(job))) ?? ends[0];
    if (running) return { runs: true, text: this.words().count(running), tone: "" };
    return {
      runs: false,
      text: last ? jobStateText(last.state, this.words()) : "",
      tone: last ? this.tone(last) : "",
    };
  });
  /** The ends that arrived with the last change. A view on the page speaks for its own job. */
  protected readonly news = linkedSignal<readonly JsyJob[], string>({
    source: this.shown,
    computation: (jobs, last) => {
      const active = new Set(last?.source.filter(isActive).map(({ id }) => id));
      const ended = jobs.filter(
        (job) => active.has(job.id) && !isActive(job) && !this.spoken.has(job.id),
      );
      if (!ended.length) return last?.value ?? "";
      return ended.map((job) => `${job.title}. ${this.ending(job)}`).join(" ");
    },
  }).asReadonly();

  protected tone(job: JsyJob) {
    return statusClass(jobTone(job));
  }

  protected ending(job: JsyJob) {
    return jobResult(job, this.words());
  }
}
