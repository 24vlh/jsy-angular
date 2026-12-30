import { DOCUMENT } from "@angular/common";
import {
  afterNextRender,
  computed,
  DestroyRef,
  inject,
  type Signal,
  signal,
  untracked,
} from "@angular/core";
import { retryDelay } from "../connection-state";
import { sameValue } from "../same";
import { isActive, type JsyJob, Pace, presentStep } from "./job-state";
import { injectJobWords } from "./job-words";

export interface JsyJobsOptions {
  /** Reads all jobs that the server knows, those that run and the last results. */
  readonly load?: (signal: AbortSignal) => Promise<readonly JsyJob[]>;
  /** Milliseconds between two looks while something runs. */
  readonly every?: number;
  /** Milliseconds while nothing runs, so a job from another device appears too. */
  readonly idle?: number;
  /** After this time without an answer the jobs say so. A single request gets no longer either. */
  readonly answerWithin?: number;
  /** Once for every job that this page saw running and that has ended. */
  readonly ended?: (job: JsyJob) => void;
}

export interface JsyJobs {
  readonly all: Signal<readonly JsyJob[]>;
  /** The jobs that run or wait. */
  readonly active: Signal<readonly JsyJob[]>;
  /** The server answered once. Before that nobody knows whether something runs. */
  readonly ready: Signal<boolean>;
  /** No answer for longer than answerWithin. The last known state stays. */
  readonly lost: Signal<boolean>;
  /** The job of a record: the one that runs, otherwise the last one. */
  find(record: string): JsyJob | undefined;
  /** Something runs or waits with this record, so another change of it has to wait. */
  isHeld(record: string): boolean;
  /** Takes a job that came another way, such as the answer to a start or an event. */
  take(job: JsyJob): void;
  /** Looks now. */
  look(): Promise<void>;
}

/** The answer, or nothing more once the request is over, also when `load` does not listen to it. */
function answer<T>(load: (signal: AbortSignal) => Promise<T>, over: AbortSignal) {
  return new Promise<T>((resolve, reject) => {
    over.addEventListener("abort", () => reject(over.reason), { once: true });
    load(over).then(resolve, reject);
  });
}

/**
 * Follows the work that a server does. The job never belongs to the page: after a reload and on
 * another device it is there again. A hidden page does not ask, and a lost connection keeps what
 * was known.
 */
export function injectJobs(options: JsyJobsOptions = {}): JsyJobs {
  const { load, every = 1000, idle = 15_000, answerWithin = 10_000 } = options;
  const page = inject(DOCUMENT);
  const words = injectJobWords();
  // Most looks bring the same again. Then nothing is drawn.
  const known = signal<readonly JsyJob[]>([], { equal: sameValue });
  const ready = signal(false);
  const lost = signal(false);
  const paces = new Map<string, { readonly of: string; readonly pace: Pace }>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let request: AbortController | undefined;
  let answered = 0;
  let failures = 0;
  let over = false;

  const all = computed(() => {
    if (!lost()) return known();
    return known().map((job) =>
      job.state === "running" ? { ...job, state: "no-answer" as const, hint: words().lost } : job,
    );
  });

  /** The time left belongs to one step. Another step, amount or attempt begins anew. */
  function measured(job: JsyJob): JsyJob {
    const { total } = job.amount ?? {};
    if (job.state !== "running" || job.left !== undefined || !job.amount || !total) {
      paces.delete(job.id);
      return job;
    }
    const place = presentStep(job);
    const of = `${place} ${total}`;
    let entry = paces.get(job.id);
    if (entry?.of !== of) {
      entry = { of, pace: new Pace() };
      paces.set(job.id, entry);
    }
    const since = job.steps?.length ? job.steps[place]?.seconds : job.seconds;
    entry.pace.look(job.amount.done, total, performance.now(), since);
    return { ...job, left: entry.pace.left };
  }

  function keep(jobs: readonly JsyJob[]) {
    const running = new Set(
      known()
        .filter(isActive)
        .map(({ id }) => id),
    );
    known.set(jobs.map(measured));
    const ids = new Set(jobs.map(({ id }) => id));
    for (const id of paces.keys()) if (!ids.has(id)) paces.delete(id);
    for (const job of jobs) if (running.has(job.id) && !isActive(job)) options.ended?.(job);
  }

  function plan() {
    clearTimeout(timer);
    if (!load || over || page.hidden) return;
    const usual = known().some(isActive) ? every : idle;
    const wait = failures ? retryDelay(failures, { first: every, longest: idle }) : usual;
    timer = setTimeout(() => void look(), wait ?? usual);
  }

  async function ask() {
    if (!load || over) return;
    clearTimeout(timer);
    // Only the newest answer counts.
    request?.abort();
    const own = new AbortController();
    request = own;
    answered ||= performance.now();
    const limit = setTimeout(() => own.abort(), answerWithin);
    try {
      const jobs = await answer(load, own.signal);
      if (request !== own || over) return;
      answered = performance.now();
      failures = 0;
      lost.set(false);
      ready.set(true);
      keep(jobs);
    } catch {
      if (request !== own || over) return;
      failures += 1;
      if (performance.now() - answered >= answerWithin) lost.set(true);
    } finally {
      clearTimeout(limit);
    }
    plan();
  }
  const look = () => untracked(ask);

  function take(job: JsyJob) {
    untracked(() => {
      const records = new Set(job.records);
      // The new job is the one that counts now for what it works on.
      const others = known().filter(
        (old) =>
          old.id !== job.id && (isActive(old) || !old.records?.some((id) => records.has(id))),
      );
      // An answer that was already on its way does not know this job.
      request?.abort();
      request = undefined;
      keep([...others, job]);
      plan();
    });
  }

  // An answer in the background would come late. Whoever comes back sees the state of now.
  const back = () => {
    if (page.hidden) clearTimeout(timer);
    else void look();
  };
  afterNextRender(() => {
    if (!load || over) return;
    page.addEventListener("visibilitychange", back);
    page.defaultView?.addEventListener("online", back);
    if (!page.hidden) void look();
  });
  inject(DestroyRef).onDestroy(() => {
    over = true;
    clearTimeout(timer);
    request?.abort();
    page.removeEventListener("visibilitychange", back);
    page.defaultView?.removeEventListener("online", back);
  });

  const has = (record: string) => (job: JsyJob) => job.records?.includes(record) ?? false;
  return {
    all,
    active: computed(() => all().filter(isActive)),
    ready: ready.asReadonly(),
    lost: lost.asReadonly(),
    find(record) {
      const mine = all().filter(has(record));
      return mine.find((job) => isActive(job) && job.state !== "waiting") ?? mine.at(-1);
    },
    isHeld: (record) => all().some((job) => isActive(job) && has(record)(job)),
    take,
    look,
  };
}
