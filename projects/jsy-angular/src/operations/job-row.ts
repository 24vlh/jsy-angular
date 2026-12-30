import { Component, computed, inject, input, LOCALE_ID } from "@angular/core";
import type { JsyJobLabels } from "../labels";
import { Press } from "../press";
import { isActive, type JsyJob, jobShort, jobTone } from "./job-state";
import { injectJobWords } from "./job-words";
import { statusClass } from "./status";

/**
 * A job in one row of a list. Put it on the cell that says how the entry is doing. While a job runs
 * the cell shows how far it is. Before and afterwards it shows its own content.
 */
@Component({
  selector: "[jsyJobRow]",
  template: `
    @if (running(); as line) {
      <span [class]="line.tone">{{ line.text }}</span>
      @if (line.percent !== null) {
        <progress class="jsy-progress" max="100" [attr.value]="line.percent" [attr.aria-label]="line.title">{{ line.percent }} %</progress>
      }
      @if (line.detail) { <small>{{ line.detail }}</small> }
    } @else {
      <ng-content/>
    }
  `,
})
export class JsyJobRow {
  readonly job = input.required<JsyJob | null | undefined>({ alias: "jsyJobRow" });
  readonly labels = input<Partial<JsyJobLabels>>({});

  private readonly words = injectJobWords(this.labels);
  private readonly locale = inject(LOCALE_ID);
  // A row that gets longer or shorter moves every row below it.
  private readonly shown = inject(Press).steady(this.job);
  protected readonly running = computed(() => {
    const job = this.shown();
    if (!job || !isActive(job)) return null;
    return {
      ...jobShort(job, this.words(), this.locale),
      title: job.title,
      tone: statusClass(jobTone(job)),
    };
  });
}
