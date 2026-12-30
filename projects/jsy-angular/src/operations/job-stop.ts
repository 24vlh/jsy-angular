import { booleanAttribute, Component, computed, inject, input } from "@angular/core";
import { JsyButton } from "../button";
import type { JsyJobLabels } from "../labels";
import { Press } from "../press";
import { type JsyJob, jobStop } from "./job-state";
import { type JsyJobTask, jobTask } from "./job-task";
import { injectJobWords } from "./job-words";

/**
 * The button that stops a job, for a row, a page or the foot of a side panel. It says what it
 * stops, turns while the job is stopping and goes away when there is nothing to stop.
 */
@Component({
  selector: "jsy-job-stop",
  imports: [JsyButton],
  template: `
    @if (text(); as text) {
      <button jsyButton type="button" [variant]="short() ? 'quiet' : 'default'" [busy]="busy()"
        [attr.aria-label]="short() ? text + ': ' + shown()?.title : null" [attr.aria-describedby]="describedBy()"
        (click)="task.run()">{{ short() ? words().stop : text }}</button>
    }
    @if (task.refused()) { <span role="alert" class="jsy-status jsy-status--negative">{{ words().refused }}</span> }
  `,
})
export class JsyJobStop {
  readonly job = input.required<JsyJob | null | undefined>();
  /** Asks the server to stop it. */
  readonly stop = input.required<JsyJobTask | null>();
  /** Only "Stop", for a row. The name for a screen reader stays complete. */
  readonly short = input(false, { transform: booleanAttribute });
  /** The ID of the words that say what stopping means. */
  readonly describedBy = input<string | null>(null);
  readonly labels = input<Partial<JsyJobLabels>>({});

  protected readonly words = injectJobWords(this.labels);
  protected readonly shown = inject(Press).steady(this.job);
  protected readonly task = jobTask(this.shown, this.stop);
  protected readonly busy = computed(() => this.task.busy() || this.shown()?.state === "stopping");
  protected readonly text = computed(() => {
    const job = this.shown();
    return job && this.stop() ? jobStop(job, this.words()) : "";
  });
}
