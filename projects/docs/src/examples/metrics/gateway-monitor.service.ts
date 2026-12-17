import type { JsyAnnouncement } from "@24vlh/jsy-angular";
import type { JsyMetricRequest, JsyMetricSnapshot } from "@24vlh/jsy-angular/operations";
import { computed, DestroyRef, Injectable, inject, signal } from "@angular/core";

type Source = "Studio" | "Workshop";
type Reply = "timeout" | "older" | "new" | "hold";
type Sample = { at: number; rate: number };
type Report = { sample: Sample | null; problem?: string };
type Attempt = { source: Source; request: JsyMetricRequest; sample: Sample | null };
const minute = 60_000;

@Injectable()
export class GatewayMonitorService {
  readonly now = signal(Date.UTC(2026, 5, 1, 10, 30));
  readonly source = signal<Source>("Studio");
  readonly next = signal<Reply>("timeout");
  readonly results = signal<readonly JsyAnnouncement[]>([]);
  readonly held = signal<Attempt | null>(null);
  private readonly reports = signal<Record<Source, Report>>({
    Studio: { sample: { rate: 12.4, at: this.now() - 2 * minute } },
    Workshop: { sample: null },
  });
  private readonly active = signal<Attempt | null>(null);
  readonly busy = computed(() => !!this.active());
  private timer?: ReturnType<typeof setTimeout>;
  private sequence = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  time(ms: number) {
    return new Date(ms).toISOString().slice(11, 16);
  }

  readonly metric = computed<JsyMetricSnapshot>(() => {
    const source = this.source();
    const { sample, problem } = this.reports()[source];
    const common = {
      sourceId: source === "Studio" ? "studio-in" : "workshop-in",
      source,
      label: "Incoming traffic",
      refresh: { label: "Refresh", pending: "Refreshing…", busy: this.busy() },
      finding: { id: "traffic", label: "Inspect" },
    };
    if (!sample)
      return {
        ...common,
        availability: "missing",
        status: "No data",
        reading: null,
        reason: problem ?? "This gateway has not sent a sample yet.",
      };
    const age = (this.now() - sample.at) / minute;
    const reading = {
      value: sample.rate,
      unit: "Mbit/s",
      observedAt: new Date(sample.at).toISOString(),
      time: `${this.time(sample.at)} UTC`,
      age: age ? `${age} min ago` : "Just now",
    };
    const reason = problem ?? (age > 5 ? "The sample is over five minutes old." : null);
    return reason
      ? { ...common, availability: "stale", status: "Last known", reading, reason }
      : { ...common, availability: "current", status: "Current", reading };
  });

  choose(value: string) {
    if (value === "new" || value === "timeout" || value === "older" || value === "hold") {
      this.next.set(value);
    }
  }

  switchTo(value: string) {
    if (value !== "Studio" && value !== "Workshop") return;
    clearTimeout(this.timer);
    this.active.set(null);
    if (this.next() === "hold") this.next.set("new");
    this.source.set(value);
    this.results.set([]);
  }

  matches(request: JsyMetricRequest) {
    const item = this.metric();
    return (
      request.sourceId === item.sourceId &&
      request.observedAt === (item.reading?.observedAt ?? null)
    );
  }

  refresh(request: JsyMetricRequest) {
    if (this.busy() || !this.matches(request)) return;
    const reply = this.next();
    if (reply === "hold" && this.held()) return;
    const source = this.source();
    const previous = this.reports()[source].sample;
    this.results.set([]);
    this.now.update((ms) => ms + minute);
    const sample =
      reply === "timeout"
        ? null
        : {
            at: reply === "older" ? (previous?.at ?? this.now() - 5 * minute) - minute : this.now(),
            rate: source === "Studio" ? 18.6 : 0,
          };
    const attempt = { source, request, sample };
    this.active.set(attempt);
    if (reply === "hold") {
      this.held.set(attempt);
    } else {
      this.timer = setTimeout(() => this.finish(attempt), 600);
    }
  }

  release() {
    const attempt = this.held();
    this.held.set(null);
    if (attempt) {
      if (this.next() === "hold") this.next.set("new");
      this.finish(attempt);
    }
  }

  private finish(attempt: Attempt) {
    const { source, sample, request } = attempt;
    // A round trip to the same gateway can leave both the ID and time unchanged.
    if (attempt !== this.active() || !this.matches(request)) {
      this.notify(`${source} reply ignored`, "The original request is no longer active.", "info");
      return;
    }
    this.active.set(null);
    const previous = this.reports()[source].sample;
    let report: Report;
    if (!sample) {
      report = {
        sample: previous,
        problem: "The gateway did not answer. Check the connection and retry.",
      };
      this.notify(
        "Refresh failed",
        `No response from ${source} at ${this.time(this.now())} UTC.`,
        "error",
      );
    } else if ((previous && sample.at <= previous.at) || this.now() - sample.at > 5 * minute) {
      report = {
        sample: previous,
        problem: "The reply contained an old sample. Request a new reading.",
      };
      this.notify(
        "Older reading ignored",
        `${source} returned a sample from ${this.time(sample.at)} UTC.`,
        "warning",
      );
    } else {
      report = { sample };
    }
    this.reports.update((all) => ({ ...all, [source]: report }));
  }

  private notify(title: string, message: string, tone: JsyAnnouncement["tone"]) {
    this.results.set([
      { id: String(++this.sequence), title, message, tone, dismissLabel: "Dismiss" },
    ]);
  }

  dismiss(id: string) {
    this.results.update((entries) => entries.filter((item) => item.id !== id));
  }
}
