import { speedText, withUnit } from "../amounts";
import { fileIssue, type JsyFileIssue, type JsyFileRules } from "./file-state";

export type JsyUploadState = "waiting" | "sending" | "done" | "failed" | "cancelled" | "refused";

export interface JsyUpload<Result = unknown> {
  readonly id: number;
  readonly file: File;
  readonly state: JsyUploadState;
  /** Bytes that arrived. */
  readonly sent: number;
  /** Bytes in a second. Null until it is known. */
  readonly speed: number | null;
  /** Which rule the file breaks. */
  readonly issue: JsyFileIssue | "empty" | null;
  /** Why it was refused or failed, in the words of the application. */
  readonly reason: string | null;
  /** What "send" returned. */
  readonly result?: Result;
}

export interface JsyUploadContext {
  /** Ends the request when someone cancels. */
  readonly signal: AbortSignal;
  /** Report how far it is. The total may be larger than the file, because a form adds to it. */
  readonly progress: (sent: number, total?: number) => void;
}

export interface JsyUploadRules extends JsyFileRules {
  /** Another rule of the application. Return the reason why a file does not fit. */
  readonly check?: (file: File) => string | null;
}

interface Run<Result> {
  readonly send: (file: File, context: JsyUploadContext) => Promise<Result>;
  /** How many travel at the same time. */
  readonly parallel: number;
  readonly rules: JsyUploadRules;
  readonly changed: (items: readonly JsyUpload<Result>[]) => void;
  readonly explain: (error: unknown) => string | null;
}

interface Transfer {
  readonly stop: AbortController;
  sent: number;
  /** Where it was at the last look, to know the speed. */
  mark: number;
  time: number;
}

const TICK = 500;

/** The newest measure counts most, but one slow moment does not make the number jump. */
export function smoothSpeed(before: number | null, now: number) {
  return before === null ? now : before * 0.7 + now * 0.3;
}

/** Sends files in their order, a few at a time, and keeps what became of each. */
export class UploadRun<Result> {
  private readonly run: Run<Result>;
  private items: readonly JsyUpload<Result>[] = [];
  private readonly transfers = new Map<number, Transfer>();
  private clock: ReturnType<typeof setInterval> | undefined;
  private last = 0;

  constructor(run: Run<Result>) {
    this.run = run;
  }

  add(files: readonly File[]) {
    const { rules } = this.run;
    const kept = this.items.filter(({ state }) => state !== "refused").length;
    let taken = 0;
    const added = files.map((file): JsyUpload<Result> => {
      const issue = file.size ? fileIssue(file, kept + taken, rules) : "empty";
      const reason = issue ? null : (rules.check?.(file) ?? null);
      const refused = issue !== null || reason !== null;
      if (!refused) taken += 1;
      this.last += 1;
      const state = refused ? "refused" : "waiting";
      return { id: this.last, file, state, sent: 0, speed: null, issue, reason };
    });
    this.items = [...this.items, ...added];
    this.advance();
  }

  cancel(id: number) {
    const item = this.items.find((entry) => entry.id === id);
    if (item?.state !== "waiting" && item?.state !== "sending") return;
    const transfer = this.transfers.get(id);
    this.transfers.delete(id);
    this.change(id, { state: "cancelled", sent: transfer?.sent ?? 0, speed: null });
    transfer?.stop.abort();
    this.advance();
  }

  retry(id: number) {
    const item = this.items.find((entry) => entry.id === id);
    if (item?.state !== "failed" && item?.state !== "cancelled") return;
    this.change(id, { state: "waiting", sent: 0, speed: null, reason: null });
    this.advance();
  }

  /** Every file that broke on its way. One that someone cancelled stays as it is. */
  retryAll() {
    for (const { id, state } of this.items) if (state === "failed") this.retry(id);
  }

  /** Take a file off the list. What travels is cancelled first. */
  remove(id: number) {
    this.cancel(id);
    this.items = this.items.filter((entry) => entry.id !== id);
    this.tell();
  }

  cancelAll() {
    // First those that wait, or a free place would let one of them start.
    for (const wanted of ["waiting", "sending"])
      for (const { id, state } of this.items) if (state === wanted) this.cancel(id);
  }

  /** Take every file off the list that no longer travels. */
  clear() {
    this.items = this.items.filter(({ state }) => state === "waiting" || state === "sending");
    this.tell();
  }

  private change(id: number, change: Partial<JsyUpload<Result>>) {
    this.items = this.items.map((item) => (item.id === id ? { ...item, ...change } : item));
  }

  private tell() {
    this.run.changed(this.items);
  }

  private advance() {
    const free = Math.max(1, this.run.parallel) - this.transfers.size;
    const next = this.items.filter(({ state }) => state === "waiting").slice(0, Math.max(0, free));
    for (const { id, file } of next) void this.send(id, file);
    if (this.transfers.size) this.clock ??= setInterval(() => this.look(), TICK);
    else {
      clearInterval(this.clock);
      this.clock = undefined;
    }
    this.tell();
  }

  private async send(id: number, file: File) {
    const transfer: Transfer = { stop: new AbortController(), sent: 0, mark: 0, time: Date.now() };
    this.transfers.set(id, transfer);
    this.change(id, { state: "sending" });
    const current = () => this.transfers.get(id) === transfer;
    let end: Partial<JsyUpload<Result>>;
    try {
      const result = await this.run.send(file, {
        signal: transfer.stop.signal,
        progress: (sent, total = file.size) => {
          const share = total > 0 ? Math.min(1, Math.max(0, sent / total)) : 0;
          transfer.sent = Math.round(share * file.size);
        },
      });
      end = { state: "done", sent: file.size, result };
    } catch (error) {
      end = { state: "failed", sent: transfer.sent, reason: this.run.explain(error) };
    }
    // Whoever cancelled it has already moved on.
    if (!current()) return;
    this.transfers.delete(id);
    this.change(id, { ...end, speed: null });
    this.advance();
  }

  private look() {
    const now = Date.now();
    for (const [id, transfer] of this.transfers) {
      const seconds = (now - transfer.time) / 1000;
      if (seconds <= 0) continue;
      const item = this.items.find((entry) => entry.id === id);
      const speed = smoothSpeed(item?.speed ?? null, (transfer.sent - transfer.mark) / seconds);
      transfer.mark = transfer.sent;
      transfer.time = now;
      this.change(id, { sent: transfer.sent, speed });
    }
    this.tell();
  }
}

export interface UploadSummary {
  readonly done: number;
  /** Every file in the list, without those that someone cancelled. */
  readonly wanted: number;
  readonly open: number;
  /** Files that failed or do not fit. */
  readonly troubled: number;
  /** Those of them that another try can bring there. */
  readonly failed: number;
  /** 0 to 100 over the bytes of the files that can travel. */
  readonly percent: number;
  /** Null while the speed is unknown or nothing moves. */
  readonly seconds: number | null;
}

export function uploadSummary(items: readonly JsyUpload[]): UploadSummary {
  const count = (...states: readonly JsyUploadState[]) =>
    items.filter(({ state }) => states.includes(state));
  const open = count("waiting", "sending");
  const travelling = count("waiting", "sending", "done", "failed");
  // A file that does not fit stands in the list too, so people count it.
  const wanted = travelling.length + count("refused").length;
  const sum = (list: readonly JsyUpload[], of: (item: JsyUpload) => number) =>
    list.reduce((total, item) => total + of(item), 0);
  const size = sum(travelling, ({ file }) => file.size);
  const speed = sum(open, (item) => item.speed ?? 0);
  const rest = ({ file, sent }: JsyUpload) => file.size - sent;
  // All together never end before the slowest of them, whose own line shows the longer time.
  const slowest = open.map((item) => (item.speed && item.speed > 1 ? rest(item) / item.speed : 0));
  return {
    done: count("done").length,
    wanted,
    open: open.length,
    troubled: count("failed", "refused").length,
    failed: count("failed").length,
    percent: size ? (100 * sum(travelling, ({ sent }) => sent)) / size : 0,
    seconds: speed > 1 ? Math.max(sum(open, rest) / speed, ...slowest) : null,
  };
}

/** "5.8 MB/s" in the language of the reader. */
export function transferSpeed(bytes: number, locale: string) {
  return speedText(bytes, locale);
}

/** "12 seconds" or "3 minutes", rounded up, because nobody minds an early end. */
export function duration(seconds: number, locale: string) {
  const [unit, size] =
    seconds < 60
      ? (["second", 1] as const)
      : seconds < 5400
        ? (["minute", 60] as const)
        : (["hour", 3600] as const);
  return withUnit(Math.max(1, Math.ceil(seconds / size)), unit, locale, { unitDisplay: "long" });
}
