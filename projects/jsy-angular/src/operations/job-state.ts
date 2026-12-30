import { durationParts, numberFormat, sizeStep, sizeText, withUnit } from "../amounts";
import type { JsyJobLabels } from "../labels";
import type { JsyStatusTone } from "./status";

/** The same states as a job in JSY Desktop. */
export type JsyJobState =
  /** Not started yet, or behind another job for the same thing. */
  | "waiting"
  | "running"
  /** Still running, but nothing was heard of it for some time. */
  | "no-answer"
  /** Someone stopped it and the work has not ended yet. */
  | "stopping"
  | "done"
  | "stopped"
  | "partly"
  | "failed"
  /** It ended and nobody can say how. */
  | "unknown"
  /** Interrupted, for example by a restart. It can go on. */
  | "unfinished";

export type JsyJobStepState =
  "waiting" | "running" | "complete" | "stopping" | "failed" | "cancelled";

export interface JsyJobStep {
  readonly title: string;
  readonly state: JsyJobStepState;
  /** Why it ended this way, or what it brought, such as "40 files". */
  readonly message?: string;
  /** How long it has run, or how long it took. */
  readonly seconds?: number;
}

/** How far the present step is. */
export interface JsyJobAmount {
  readonly done: number;
  /** Leave it out while nobody knows it. */
  readonly total?: number;
  /** Without a unit the numbers count things. */
  readonly unit?: "byte" | "percent";
  /** Own words instead of "12 of 40", for example "12 of 40 files". */
  readonly text?: string;
}

/**
 * One piece of work that takes time, as the server knows it. It is plain data, so a page that was
 * loaded again and another device show the same.
 */
export interface JsyJob {
  readonly id: string;
  /** What it does, for example "Install Home Assistant". */
  readonly title: string;
  readonly state: JsyJobState;
  readonly steps?: readonly JsyJobStep[];
  readonly amount?: JsyJobAmount;
  /** What happens now, for example the name of a file. */
  readonly now?: string;
  /** What can help while the work waits for something outside. */
  readonly hint?: string;
  /** How long it has run, or how long it took. Never a time of day, because clocks differ. */
  readonly seconds?: number;
  /** Seconds left, when the server knows them. Otherwise injectJobs() measures. */
  readonly left?: number;
  /** What the stop button says, for example "Stop downloading". None while it can't be stopped. */
  readonly stopWords?: string;
  /** What stopping means: what stays, what goes and what is not done then. */
  readonly stopEffect?: string;
  /** How it ended, in a sentence. After a problem the reason and how things are now. */
  readonly result?: string;
  /** Own words for the button that starts it again. Null when it can't be started again. */
  readonly retryWords?: string | null;
  /** The job that has to end first, while this one waits. */
  readonly waitsFor?: string;
  /** What it works on, by identity. A row finds its job with this. */
  readonly records?: readonly string[];
  /** The page that shows it. */
  readonly href?: string;
}

export const isActive = ({ state }: JsyJob) =>
  state === "waiting" || state === "running" || state === "no-answer" || state === "stopping";

/** The step that the amount, the time left and the bar belong to. */
export const presentStep = ({ steps = [] }: JsyJob) =>
  steps.reduce(
    (found, { state }, index) => (state === "running" || state === "stopping" ? index : found),
    -1,
  );

/** Whole percent, or null while the total is unknown. The last percent comes only with the end. */
export function jobPercent({ done, total = 0 }: JsyJobAmount) {
  if (!(total > 0) || !Number.isFinite(done)) return null;
  const share = Math.floor((100 * done) / total);
  return Math.max(0, Math.min(done < total ? 99 : 100, share));
}

export function jobAmount(amount: JsyJobAmount, words: JsyJobLabels, locale: string) {
  const { done, total, unit, text } = amount;
  if (text) return text;
  if (unit === "percent") {
    const percent = jobPercent({ done, total: total ?? 100 }) ?? 0;
    return numberFormat(locale, { style: "percent" }).format(percent / 100);
  }
  // Both numbers in the unit of the larger one, so they can be compared.
  const step = unit === "byte" ? sizeStep(Math.max(done, total ?? 0)) : 0;
  const places = step > 1 ? 1 : 0;
  const digits = { maximumFractionDigits: places, minimumFractionDigits: places };
  const plain = numberFormat(locale, digits);
  const named = (value: number) =>
    unit === "byte" ? sizeText(value, locale, step, digits) : plain.format(value);
  return total === undefined
    ? named(done)
    : words.of(plain.format(done / 1000 ** step), named(total));
}

/** "40 seconds", "3 minutes" or "1 hour 20 minutes". */
export function jobTime(seconds: number, locale: string) {
  // Above a minute nobody needs the seconds.
  const rounded = seconds < 59.5 ? Math.round(seconds) : Math.round(seconds / 60) * 60;
  const none = withUnit(0, "second", locale, { unitDisplay: "long" });
  return durationParts(rounded, locale).join(" ") || none;
}

/** "2:05" or "1:02:05", for a time that counts on. */
export function jobClock(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  const two = (value: number) => String(value).padStart(2, "0");
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor(whole / 60) % 60;
  return hours ? `${hours}:${two(minutes)}:${two(whole % 60)}` : `${minutes}:${two(whole % 60)}`;
}

/** "about 2 minutes left", or nothing while it would only be a guess. */
export function jobLeft({ state, left }: JsyJob, words: JsyJobLabels, locale: string) {
  if (state !== "running" || left === undefined) return "";
  return left < 10 ? words.soon : words.left(jobTime(left, locale));
}

const STATE_WORDS = {
  waiting: "waiting",
  running: "running",
  "no-answer": "noAnswer",
  stopping: "stopping",
  done: "done",
  stopped: "stopped",
  partly: "partly",
  failed: "failed",
  unknown: "unknown",
  unfinished: "unfinished",
} as const satisfies Record<JsyJobState, keyof JsyJobLabels>;

export const jobStateText = (state: JsyJobState, words: JsyJobLabels) => words[STATE_WORDS[state]];

/** How it ended, in a sentence. */
export const jobResult = (job: JsyJob, words: JsyJobLabels) =>
  isActive(job) ? "" : job.result || jobStateText(job.state, words);

/** What the stop button says. Empty while there is nothing to stop. */
export function jobStop(job: JsyJob, words: JsyJobLabels) {
  if (!isActive(job)) return "";
  // A job that waits did nothing yet, so it can always be taken back.
  return job.stopWords || (job.state === "waiting" ? words.takeBack : "");
}

/** What the button of the result says. Null when nothing can be done again. */
export function jobRetry({ state, retryWords }: JsyJob, words: JsyJobLabels) {
  if (retryWords !== undefined) return retryWords;
  if (state === "failed" || state === "partly") return words.retry;
  if (state === "stopped") return words.restart;
  // After an unknown end only the application can tell whether it may run a second time.
  return state === "unfinished" ? words.continue : null;
}

const TONES: Readonly<Record<JsyJobState, JsyStatusTone>> = {
  waiting: "waiting",
  running: "running",
  "no-answer": "warning",
  stopping: "running",
  done: "positive",
  stopped: "none",
  partly: "warning",
  failed: "negative",
  unknown: "warning",
  unfinished: "warning",
};
export const jobTone = ({ state }: JsyJob) => TONES[state];

const STEP_TONES: Readonly<Record<JsyJobStepState, JsyStatusTone>> = {
  waiting: "waiting",
  running: "running",
  complete: "positive",
  stopping: "running",
  failed: "negative",
  cancelled: "none",
};

export interface JobLine {
  readonly title: string;
  readonly tone: JsyStatusTone;
  /** The state for people who don't see the sign. */
  readonly word: string;
  readonly current: boolean;
  /** 0 to 100, only for the present step and only with a known total. */
  readonly percent: number | null;
  readonly texts: readonly string[];
}

const joined = (parts: readonly string[], between: string) => parts.filter(Boolean).join(between);

/** The steps as they are drawn. A job without steps is one line until its result replaces it. */
export function jobLines(job: JsyJob, words: JsyJobLabels, locale: string): readonly JobLine[] {
  const { steps = [], amount, state } = job;
  const active = isActive(job);
  const percent = active && amount ? jobPercent(amount) : null;
  const progress = joined(
    [amount ? jobAmount(amount, words, locale) : "", jobLeft(job, words, locale)],
    " · ",
  );
  if (!steps.length)
    return active
      ? [
          {
            title: job.now || job.title,
            tone: TONES[state],
            word: jobStateText(state, words),
            current: state !== "waiting",
            percent,
            texts: state === "waiting" || !progress ? [] : [progress],
          },
        ]
      : [];
  const present = presentStep(job);
  const stepWords: Readonly<Record<JsyJobStepState, string>> = {
    waiting: active ? words.waiting : words.notReached,
    running: words.running,
    complete: words.done,
    stopping: words.stopping,
    failed: words.failed,
    cancelled: words.stopped,
  };
  return steps.map((step, index) => {
    const current = active && index === present;
    const took =
      step.state === "complete" && step.seconds && step.seconds >= 1
        ? jobTime(step.seconds, locale)
        : "";
    // The result below gives the reason of the job, so the step does not say it too.
    const message = step.message && step.message !== job.result ? step.message : "";
    return {
      title: step.title,
      // What an ended job never came to does not wait any more.
      tone: step.state === "waiting" && !active ? "none" : STEP_TONES[step.state],
      word: stepWords[step.state],
      current,
      percent: current ? percent : null,
      texts: (current ? [progress, job.now ?? message] : [joined([message, took], " · ")]).filter(
        Boolean,
      ),
    };
  });
}

/** One line for a row: what happens and how far it is. */
export function jobShort(job: JsyJob, words: JsyJobLabels, locale: string) {
  const step = job.steps?.[presentStep(job)];
  const percent = job.amount ? jobPercent(job.amount) : null;
  const what =
    job.state === "running"
      ? (step?.title ?? job.now ?? job.title)
      : jobStateText(job.state, words);
  return {
    text: joined(
      [
        what,
        job.state === "running" && percent !== null
          ? new Intl.NumberFormat(locale, { style: "percent" }).format(percent / 100)
          : "",
      ],
      ", ",
    ),
    percent,
    detail: jobLeft(job, words, locale),
  };
}

/** Tens of seconds, minutes, five minutes, quarters of an hour. */
const roundTo = (seconds: number) =>
  seconds < 55 ? 10 : seconds < 570 ? 60 : seconds < 3420 ? 300 : 900;

/**
 * How long the present step still takes, counted as in JSY Desktop: only once the speed is known,
 * rounded, and steady instead of jumping with every report.
 */
export class Pace {
  /** Seconds, already rounded. Undefined while it is only a guess. */
  left: number | undefined;
  private begun: { readonly at: number; readonly done: number } | undefined;
  private time = 0;
  private last = 0;
  private speed = 0;
  private longer = 0;

  /** "now" is in milliseconds. "since" are the seconds that the step already runs, when known. */
  look(done: number, total: number, now: number, since = 0) {
    if (!this.begun || done < this.last) {
      // A page that opens in the middle knows the average at once.
      this.begun = { at: now - since * 1000, done: since ? 0 : done };
      [this.time, this.last, this.speed, this.left] = [
        this.begun.at,
        this.begun.done,
        0,
        undefined,
      ];
      if (!since) return;
    }
    const passed = (now - this.time) / 1000;
    const age = (now - this.begun.at) / 1000;
    if (passed < 0.9) return;
    // At the beginning this is the average of everything.
    const weight = Math.max(1 - Math.exp(-passed / 30), passed / age);
    this.speed += ((done - this.last) / passed - this.speed) * weight;
    [this.time, this.last] = [now, done];
    const left = this.speed > 0 ? (total - done) / this.speed : Number.POSITIVE_INFINITY;
    const said = this.left;
    this.longer = said !== undefined && left > said + 1.2 * roundTo(said) ? this.longer + 1 : 0;
    if (left > 48 * 3600 || age < 5 || (done - this.begun.done < total * 0.01 && age < 20))
      this.left = undefined;
    else if (said === undefined || left < said - 0.6 * roundTo(left) || this.longer === 10) {
      this.left = Math.round(left / roundTo(left)) * roundTo(left);
      this.longer = 0;
    }
  }
}
