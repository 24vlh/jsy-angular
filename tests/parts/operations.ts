import {
  JsyCodeBlock,
  JsyCodeFiles,
  JsyDeveloper,
  type JsyDeveloperView,
} from "@24vlh/jsy-angular/developer";
import {
  type JsyDay,
  JsyDays,
  JsyInspection,
  type JsyInspectionSnapshot,
  JsyLiveLog,
  JsyLogBuffer,
  type JsyLogLine,
  JsyMeter,
  JsyMetric,
  type JsyMetricSnapshot,
  type JsyOutcomeRequest,
  type JsyOutcomeSnapshot,
  JsyOutcomes,
  JsyReview,
  type JsyReviewAttempt,
  JsyTrend,
} from "@24vlh/jsy-angular/operations";
import { Component, computed, DestroyRef, inject, signal } from "@angular/core";

/** Some rows are higher than the others, in the middle and near the end. */
const high = (number: number) =>
  number % 7 === 0 &&
  ((number > 60_000 && number < 70_000) || (number > 99_960 && number < 99_990));

const line = (number: number): JsyLogLine => ({
  time: `T${number}`,
  source: number % 10 ? "copy" : "check",
  message: high(number) ? `Line ${number}\n\n\n.` : `Line ${number}`,
  tone: number % 50 ? undefined : "warning",
});

@Component({
  selector: "parts-operations",
  imports: [
    JsyCodeBlock,
    JsyCodeFiles,
    JsyDays,
    JsyDeveloper,
    JsyInspection,
    JsyLiveLog,
    JsyMeter,
    JsyMetric,
    JsyOutcomes,
    JsyReview,
    JsyTrend,
  ],
  template: `
    <h1>Operations</h1>
    <section id="log">
      <button type="button" class="add" (click)="add(1)">Add a line</button>
      <button type="button" class="busy" (click)="busy()">Fifty a second</button>
      <button type="button" class="filter" (click)="matches.set(matches() ? null : checksOnly)">Only checks</button>
      <button type="button" class="again" (click)="buffer.clear(); add(5)">Start again</button>
      <jsy-live-log label="Transfer log" selectable [snapshot]="buffer.snapshot()" [matches]="matches()"
        (reviewRequested)="reviewed.set($event.entries.length + ' ' + $event.entries[0].message)"/>
      <output>{{ reviewed() }}</output>
    </section>
    <section id="metrics">
      <jsy-metric label="Free space" [value]="space()" unit="GB" tone="warning" [updated]="moment"/>
      <button type="button" class="space" (click)="space.set(space() + 1)">Another value</button>
      <jsy-metric [snapshot]="delay()" (refreshRequested)="ask()"/>
      <button type="button" class="reply" (click)="reply()">Reply</button>
      <button type="button" class="lose" (click)="lose()">Lose the reading</button>
      <p><meter jsyMeter #disk="jsyMeter" label="Disk" [value]="used()" max="256" warnAt="200" criticalAt="240"></meter>
        <span class="tone">{{ disk.tone() ?? "none" }}</span></p>
      <button type="button" class="fill" (click)="used.set(used() + 60)">Fill the disk</button>
      <jsy-days label="Copies in the last two weeks" [days]="days"/>
    </section>
    <section id="trend">
      <button type="button" class="next" (click)="next()">Next reading</button>
      <jsy-trend [snapshot]="load()" (sampleRequested)="chosen.set($event.sampleId)"/>
      <output>{{ chosen() }}</output>
    </section>
    <section id="outcomes">
      <button type="button" class="report" (click)="revision.set(revision() + 1)">Another report</button>
      <jsy-outcomes label="Copies" [snapshot]="results()" (inspectRequested)="note($event)"
        (retryRequested)="outcome.set('retry ' + $event.ids.join(' '))"/>
      <output>{{ outcome() }}</output>
    </section>
    <section id="review">
      <jsy-review [snapshot]="plan()" [attempt]="attempt()" (confirmRequested)="approve()"/>
      <button type="button" class="other" (click)="minutes.set(minutes() - 1)">Other facts</button>
      <button type="button" class="refuse" (click)="attempt.set(null)">Refuse</button>
      <output>{{ approvals() }}</output>
    </section>
    <section id="inspection"><jsy-inspection [snapshot]="document"/></section>
    <section id="code">
      <jsy-code-files label="Reading" [files]="files" [(activeId)]="file"/>
      <jsy-code-block class="refused" caption="Setup" language="shell" [source]="command" [copyWith]="refuse"/>
      <output>{{ file() }}</output>
    </section>
    <section id="developer">
      <jsy-developer [views]="views" [(activeId)]="topic"><h2>{{ topic() }}</h2></jsy-developer>
    </section>
  `,
})
export class Operations {
  readonly buffer = new JsyLogBuffer({ capacity: 100_000 });
  readonly checksOnly = ({ source }: JsyLogLine) => source === "check";
  readonly matches = signal<((line: JsyLogLine) => boolean) | null>(null);
  readonly reviewed = signal("");
  private timer?: ReturnType<typeof setInterval>;

  readonly moment = new Date(Date.UTC(2026, 4, 4, 10, 30));
  readonly space = signal(24);
  readonly used = signal(150);
  readonly delay = signal<JsyMetricSnapshot>({
    sourceId: "quay",
    label: "Delay",
    source: "Quay",
    reading: { value: 0.1 + 0.2, unit: "s", observedAt: "2026-05-04T10:30:00Z", time: "10:30" },
    refresh: {},
  });
  readonly days: readonly JsyDay[] = Array.from({ length: 14 }, (_, index) => ({
    date: `2026-05-${String(index + 1).padStart(2, "0")}`,
    text: index === 5 ? "Copy failed" : index === 8 ? "Not planned" : "Copied",
    tone: index === 5 ? "negative" : index === 8 ? undefined : "positive",
  }));

  readonly count = signal(5000);
  readonly chosen = signal("");
  readonly load = computed(() => ({
    title: "Load",
    primary: "Load",
    unit: "%",
    samples: Array.from({ length: 5000 }, (_, index) => {
      const number = this.count() - 4999 + index;
      return { label: `Minute ${number}`, value: number % 100 };
    }),
  }));

  readonly revision = signal(1);
  readonly outcome = signal("");
  private readonly asked = signal(0);
  readonly results = computed<JsyOutcomeSnapshot>(() => ({
    target: "Archive",
    attemptId: "1",
    revision: this.revision(),
    items: [
      { id: "tide", label: "Tide", status: "Unknown", tone: "waiting", action: "inspect" },
      { id: "wind", label: "Wind", status: "Failed", tone: "negative", action: "retry" },
      { id: "log", label: "Log", status: `Report ${this.revision()}`, tone: "running" },
    ],
  }));

  readonly minutes = signal(5);
  readonly plan = computed(() => ({
    reviewId: 6 - this.minutes(),
    target: "Station",
    changes: [{ label: "Interval", current: "10 min", proposed: `${this.minutes()} min` }],
  }));
  readonly attempt = signal<JsyReviewAttempt | null>(null);
  readonly approvals = signal(0);

  readonly document: JsyInspectionSnapshot = {
    documentId: "memo",
    revision: "3",
    title: "Memo",
    report: {
      documentId: "memo",
      revision: "3",
      attemptId: "a",
      conclusion: { label: "Incomplete", tone: "warning" },
      findings: [
        {
          id: "one",
          label: "Signature",
          status: { label: "Valid", tone: "positive" },
          detail: "Signed.",
        },
        {
          id: "two",
          label: "Date",
          status: { label: "Missing", tone: "negative" },
          detail: "The date is missing.",
          evidence: [{ label: "Page", value: "2" }],
          help: "A date shows when the text was signed.",
        },
      ],
    },
  };

  readonly file = signal<string | null>("type");
  readonly files = [
    { id: "type", name: "reading.ts", source: "export interface Reading {\n  depth: number;\n}\n" },
    { id: "data", name: "reading.json", source: '{ "depth": 2.4 }' },
  ];
  readonly command = "sudo setup # once\n\nsetup --check\n";
  readonly refuse = () => Promise.reject(new Error("No clipboard"));

  readonly topic = signal("start");
  readonly views: readonly JsyDeveloperView[] = [
    {
      id: "start",
      label: "Start",
      href: "#start",
      groups: [
        {
          id: "first",
          label: "First steps",
          links: [{ id: "install", label: "Install", href: "#install" }],
        },
      ],
    },
    { id: "news", label: "News", href: "#news" },
  ];

  constructor() {
    this.add(100_000);
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer));
  }

  add(count: number) {
    const { total } = this.buffer.snapshot();
    this.buffer.append(Array.from({ length: count }, (_, index) => line(total + index + 1)));
  }

  busy() {
    this.timer = setInterval(() => this.add(2), 20);
  }

  ask() {
    this.delay.update((metric) => ({ ...metric, refresh: { busy: true } }));
  }

  reply() {
    this.delay.update((metric) => ({
      ...metric,
      refresh: {},
      reading: { value: 0.5, unit: "s", observedAt: "2026-05-04T10:31:00Z", time: "10:31" },
    }));
  }

  lose() {
    this.delay.update((metric) => ({ ...metric, availability: "stale" }));
  }

  next() {
    this.count.update((count) => count + 1);
  }

  note({ itemId }: JsyOutcomeRequest) {
    this.asked.update((count) => count + 1);
    this.outcome.set(`${itemId} ${this.asked()}`);
  }

  approve() {
    this.approvals.update((count) => count + 1);
    this.attempt.set({ attemptId: "r", kind: "pending", message: "Sending" });
  }
}
