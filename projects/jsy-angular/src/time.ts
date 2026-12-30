import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  LOCALE_ID,
  signal,
} from "@angular/core";
import { injectZone } from "./format-options";
import { injectLabels } from "./labels";
import { calendarTime, dateText, relativeTime, timeOf } from "./time-state";

/** A moment in words that stay right, with the full date and time on hover and for machines. */
@Component({
  selector: "time[jsyTime]",
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { "[attr.datetime]": "machine()", "[attr.title]": "full() || null" },
  template: "{{ text() }}",
})
export class JsyTime {
  /** Without a value, and for a text that is no date, it says "unknown". */
  readonly jsyTime = input.required<Date | string | number | null | undefined>();
  /**
   * "relative" says how long ago, "calendar" says "today at 03:15" or the day with its hour, "date"
   * and "moment" show the day without and with the hour, "clock" only the hour.
   */
  readonly show = input<"relative" | "calendar" | "date" | "moment" | "clock">("relative");
  /** A time zone such as Europe/Helsinki. By default the one of the application, or of the reader. */
  readonly timeZone = input<string>();

  private readonly locale = inject(LOCALE_ID);
  private readonly place = injectZone();
  private readonly zone = computed(() => this.timeZone() ?? this.place());
  private readonly words = injectLabels("formats", { unknown: "unknown" });
  // The server does not know when the page is read, so it shows the date.
  private readonly now = signal<number | null>(null);
  private readonly time = computed(() => timeOf(this.jsyTime()));

  protected readonly machine = computed(() => {
    const time = this.time();
    return time === null ? null : new Date(time).toISOString();
  });
  protected readonly full = computed(() => this.format("full", "short"));
  protected readonly text = computed(() => {
    const time = this.time();
    const now = this.now();
    if (time === null) return this.words().unknown;
    if (this.show() === "moment") return this.format("medium", "short");
    if (this.show() === "clock") return this.format(undefined, "short");
    if (this.show() === "date" || now === null) return this.format("medium");
    return this.live(time, now).text;
  });

  constructor() {
    afterRenderEffect((cleanup) => {
      const time = this.time();
      if (time === null || !["relative", "calendar"].includes(this.show())) return;
      const now = this.now();
      if (now === null) {
        this.now.set(Date.now());
        return;
      }
      const { next } = this.live(time, now);
      const update = () => {
        if (!document.hidden) this.now.set(Date.now());
      };
      document.addEventListener("visibilitychange", update);
      const timer = next === null ? undefined : setTimeout(update, Math.max(1000, next));
      cleanup(() => {
        clearTimeout(timer);
        document.removeEventListener("visibilitychange", update);
      });
    });
  }

  /** Words that change while the page is open. */
  private live(time: number, now: number) {
    return this.show() === "calendar"
      ? calendarTime(time, now, this.locale, this.zone())
      : relativeTime(time, now, this.locale);
  }

  private format(dateStyle?: "full" | "medium", timeStyle?: "short") {
    const time = this.time();
    if (time === null) return "";
    const format = { dateStyle, timeStyle, timeZone: this.zone() };
    return dateText(new Intl.DateTimeFormat(this.locale, format), time);
  }
}
