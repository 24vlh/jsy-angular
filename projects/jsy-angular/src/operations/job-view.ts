import {
  afterRenderEffect,
  Component,
  computed,
  contentChild,
  DestroyRef,
  Directive,
  ElementRef,
  effect,
  Injectable,
  inject,
  input,
  LOCALE_ID,
  linkedSignal,
  signal,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import { uniqueId } from "../ids";
import type { JsyJobLabels } from "../labels";
import { Press } from "../press";
import {
  isActive,
  type JsyJob,
  jobClock,
  jobLines,
  jobResult,
  jobRetry,
  jobStateText,
  jobStop,
  jobTime,
  presentStep,
} from "./job-state";
import { JsyJobStop } from "./job-stop";
import { type JsyJobTask, jobTask } from "./job-task";
import { injectJobWords } from "./job-words";

/** The jobs that a view on this page already speaks about. */
@Injectable({ providedIn: "root" })
export class SpokenJobs {
  private readonly ids = signal<readonly string[]>([]);

  has(id: string) {
    return this.ids().includes(id);
  }

  /** Returns a function that takes it back. */
  add(id: string) {
    this.ids.update((ids) => [...ids, id]);
    return () =>
      this.ids.update((ids) => {
        const place = ids.indexOf(id);
        return ids.filter((_, index) => index !== place);
      });
  }
}

/** Marks a button or link for what comes after the end. It stands beside the result. */
@Directive({ selector: "[jsyJobNext]" })
export class JsyJobNext {}

const NOTICES: Partial<Record<JsyJob["state"], string>> = {
  done: "jsy-notice jsy-notice--success",
  failed: "jsy-notice jsy-notice--error",
  partly: "jsy-notice jsy-notice--warning",
  unknown: "jsy-notice jsy-notice--warning",
  unfinished: "jsy-notice jsy-notice--warning",
};

/**
 * A job with its steps, how far it is, the time left, what stopping means and then its result with
 * the next step. It only shows the record. Leaving the page stops nothing.
 */
@Component({
  selector: "jsy-job-view",
  imports: [JsyButton, JsyJobStop],
  host: {
    class: "jsy-stack",
    role: "group",
    tabindex: "-1",
    "[attr.aria-label]": "shown().title",
    "(focusin)": "held = $any($event.target)",
    "(focusout)": "leave($event)",
  },
  template: `
    @if (lines().length) {
      <ol class="jsy-steps jsy-steps--list" [attr.aria-label]="shown().title">
        @for (line of lines(); track $index) {
          <li [class]="'jsy-step--' + line.tone" [attr.aria-current]="line.current ? 'step' : null">
            <span><span [id]="id + $index">{{ line.title }}</span><span class="jsy-sr-only">. {{ line.word }}</span></span>
            @if (line.percent !== null) {
              <progress class="jsy-progress" max="100" [attr.value]="line.percent"
                [attr.aria-labelledby]="id + $index">{{ line.percent }} %</progress>
            }
            @for (text of line.texts; track $index) { <small>{{ text }}</small> }
          </li>
        }
      </ol>
    }
    @if (help(); as text) { <p class="jsy-status" [class.jsy-status--warning]="!waits()">{{ text }}</p> }
    @if (active()) {
      @if (time(); as text) { <small>{{ text }}</small> }
      @if (stoppable()) {
        <div class="jsy-cluster">
          <jsy-job-stop [job]="shown()" [stop]="stop()" [labels]="labels()" [describedBy]="shown().stopEffect ? id + 'effect' : null"/>
          @if (shown().stopEffect; as effect) { <small class="jsy-grow" [id]="id + 'effect'">{{ effect }}</small> }
        </div>
      }
    } @else {
      <div #ending [class]="notice()" tabindex="-1">
        <div class="jsy-notice__content">
          @if (title(); as text) { <strong class="jsy-notice__title">{{ text }}</strong> }
          <p class="jsy-notice__message">{{ result() }}</p>
          @if (time(); as text) { <small>{{ text }}</small> }
          @if (retryText() || next()) {
            <div class="jsy-notice__actions">
              @if (retryText(); as text) {
                <button jsyButton type="button" variant="primary" [busy]="retrying.busy()" (click)="retrying.run()">{{ text }}</button>
              }
              <ng-content select="[jsyJobNext]"/>
            </div>
          }
        </div>
      </div>
    }
    @if (retrying.refused()) { <p role="alert" class="jsy-status jsy-status--negative">{{ words().refused }}</p> }
    <ng-content/>
    <span class="jsy-sr-only" role="status">{{ news() }}</span>
  `,
})
export class JsyJobView {
  readonly job = input.required<JsyJob>();
  /** Asks the server to stop it. Without it the button can stand elsewhere, as jsy-job-stop. */
  readonly stop = input<JsyJobTask | null>(null);
  /** Starts it again, or goes on where it stopped. Without it the result has no such button. */
  readonly retry = input<JsyJobTask | null>(null);
  readonly labels = input<Partial<JsyJobLabels>>({});

  protected readonly words = injectJobWords(this.labels);
  protected readonly id = `${uniqueId("job")}-`;
  protected readonly next = contentChild(JsyJobNext);
  // A step that ends adds or takes lines. The stop button must not leave the pointer that holds it.
  protected readonly shown = inject(Press).steady(this.job);
  protected readonly active = computed(() => isActive(this.shown()));
  protected readonly waits = computed(() => this.shown().state === "waiting");
  protected readonly retrying = jobTask(this.shown, this.retry);

  private readonly locale = inject(LOCALE_ID);
  protected readonly lines = computed(() => jobLines(this.shown(), this.words(), this.locale));
  protected readonly help = computed(() => {
    const { state, hint = "", waitsFor } = this.shown();
    if (state === "waiting") return waitsFor ? this.words().after(waitsFor) : "";
    if (state === "no-answer") return hint || this.words().quiet;
    return state === "running" ? hint : "";
  });
  protected readonly time = computed(() => {
    const { state, seconds = 0 } = this.shown();
    if (state === "waiting" || seconds < 1) return "";
    return this.active()
      ? this.words().soFar(jobClock(seconds))
      : this.words().took(jobTime(seconds, this.locale));
  });
  protected readonly stoppable = computed(
    () => !!this.stop() && !!jobStop(this.shown(), this.words()),
  );
  protected readonly retryText = computed(() =>
    this.retry() ? jobRetry(this.shown(), this.words()) : null,
  );
  protected readonly result = computed(() => jobResult(this.shown(), this.words()));
  protected readonly notice = computed(() => NOTICES[this.shown().state] ?? "jsy-notice");
  /** These three are not plain from the reason alone. */
  protected readonly title = computed(() => {
    const { state } = this.shown();
    const text = jobStateText(state, this.words());
    const plain = state !== "partly" && state !== "unknown" && state !== "unfinished";
    return plain || text === this.result() ? "" : text;
  });

  /** What a screen reader has to say now: a new step, a hint and the end. Never the percent. */
  private readonly said = computed(() => {
    const job = this.shown();
    const words = this.words();
    if (!isActive(job)) return [this.title(), this.result()].filter(Boolean).join(". ");
    if (job.state === "stopping") return words.stopping;
    if (this.help()) return this.help();
    const place = presentStep(job);
    const { length = 0 } = job.steps ?? [];
    return place < 0 ? "" : words.step(place + 1, length, job.steps?.[place].title ?? "");
  });
  // The first content of the page is no news.
  protected readonly news = linkedSignal<string, string>({
    source: this.said,
    computation: (text, last) => (last ? text : ""),
  }).asReadonly();

  protected held: HTMLElement | null = null;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly ending = viewChild<ElementRef<HTMLElement>>("ending");

  constructor() {
    const spoken = inject(SpokenJobs);
    const id = computed(() => this.job().id);
    let end = () => {};
    effect(() => {
      end();
      end = spoken.add(id());
    });
    inject(DestroyRef).onDestroy(() => end());
    // The button that was used goes away with its state. The focus goes to what it led to, and not
    // to the next button, which a key that is still held would press.
    afterRenderEffect(() => {
      this.shown();
      const ending = this.ending()?.nativeElement;
      if (!this.held || this.held.isConnected) return;
      this.held = null;
      const { activeElement, body } = this.host.ownerDocument;
      if (!activeElement || activeElement === body)
        (ending ?? this.host).focus({ preventScroll: true });
    });
  }

  protected leave(event: FocusEvent) {
    if (event.relatedTarget) this.held = null;
  }
}
