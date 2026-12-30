import {
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  DestroyRef,
  type ElementRef,
  inject,
  input,
  linkedSignal,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { counted } from "../amounts";
import { JsyButton } from "../button";
import { injectDrawNow } from "../draw-now";
import { JsyMarked } from "../find/marked";
import { injectZone } from "../format-options";
import { injectLabels, type JsyLogLabels } from "../labels";
import { JsyRowFind, ROW_FIND_WORDS } from "../row-find";
import { nextPlace } from "../row-range";
import { RowWindow } from "../row-window";
import { saveFile } from "../save-file";
import { rowSearch } from "../search-text";
import { injectShiftPress } from "../shift-press";
import { logFile } from "./log-file";
import {
  allLines,
  type JsyLogLine,
  type JsyLogReview,
  type JsyLogSnapshot,
  type LogMatches,
  logReview,
  logRows,
  matchLines,
  readLog,
} from "./log-state";

type LogFilter = (line: JsyLogLine) => boolean;

/**
 * Follows the newest lines and stands still as soon as someone reads. Only the rows around the
 * visible ones are in the page, so a long log stays quick.
 */
@Component({
  selector: "jsy-live-log",
  imports: [JsyButton, JsyMarked, JsyRowFind],
  host: { class: "jsy-stack" },
  template: `
    <div class="jsy-cluster">
      <button #toggle jsyButton type="button" (click)="held() ? resume() : pause(false)">
        {{ held() ? (ticked().size ? words().resumeAndClear : words().resume) : words().pause }}
      </button>
      <span class="jsy-status" [class.jsy-status--warning]="!!held()" [class.jsy-status--positive]="!held()">
        {{ held() ? words().paused(latest().total - log().total) : words().following }}
      </span>
      @if (saveAs()) {
        <button jsyButton variant="quiet" type="button" [disabled]="!count()" (click)="save(!!matches())">
          {{ matches() ? words().saveShown : words().save }}
        </button>
        @if (matches()) {
          <button jsyButton variant="quiet" type="button" (click)="save(false)">{{ words().save }}</button>
        }
      }
    </div>
    @if (searchable()) {
      <jsy-row-find [words]="words()" [(query)]="query" [at]="at()" [total]="found()?.length ?? 0"
        [row]="currentText()" (moved)="seek($event)"/>
    }
    <section #viewport class="jsy-log" role="log" tabindex="0" [attr.aria-label]="label() ?? words().region"
      [attr.aria-live]="held() ? 'off' : live()" (keydown)="press($event)">
      @if (range().before; as height) { <svg aria-hidden="true" display="block" width="1" [attr.height]="height"></svg> }
      @for (row of rows(); track row.sequence) {
        <div class="jsy-log__entry" [class.jsy-log__entry--warning]="row.line.tone === 'warning'"
          [class.jsy-log__entry--negative]="row.line.tone === 'negative'"
          [attr.aria-current]="row.sequence === current() ? 'true' : null">
          <time [jsyMarked]="row.line.time" [query]="sought()"></time>
          @if (selectable()) {
            <label class="jsy-choice">
              <input class="jsy-checkbox" type="checkbox" [attr.aria-label]="words().select(row.line)"
                [checked]="ticked().has(row.sequence)" [tabIndex]="row.sequence === stop() ? 0 : -1"
                (focus)="enter(row.sequence)" (click)="tick($event, row.sequence)">
              <strong [jsyMarked]="row.line.source" [query]="sought()"></strong>
            </label>
          } @else {
            <strong [jsyMarked]="row.line.source" [query]="sought()"></strong>
          }
          <span [jsyMarked]="row.line.message" [query]="sought()"></span>
        </div>
      } @empty {
        <p>{{ words().empty }}</p>
      }
      @if (range().after; as height) { <svg aria-hidden="true" display="block" width="1" [attr.height]="height"></svg> }
    </section>
    @if (selectable()) {
      <div class="jsy-cluster">
        <button jsyButton variant="primary" type="button" [disabled]="!ticked().size"
          (click)="review()">{{ words().review(ticked().size, chosen().hidden) }}</button>
        <button jsyButton variant="quiet" type="button" [disabled]="!ticked().size"
          (click)="ticked.set(none); toggle.focus()">{{ words().clear }}</button>
      </div>
    }
    @if (forgotten()) {
      <small class="jsy-status jsy-status--warning">{{ words().expired(forgotten()) }}</small>
    }
  `,
})
export class JsyLiveLog {
  /** The snapshot of a JsyLogBuffer, one of your own, or an array for a log that is finished. */
  readonly snapshot = input.required<JsyLogSnapshot | readonly JsyLogLine[]>();
  /** Names the log for people who jump between regions. */
  readonly label = input<string>();
  /** Which lines to show. Give a new function when the filter changes. */
  readonly matches = input<LogFilter | null>(null);
  /** A box on every line, to review or copy some of them. */
  readonly selectable = input(false, { transform: booleanAttribute });
  /** A field that searches in the lines, counts the matches and goes from one to the next. */
  readonly searchable = input(false, { transform: booleanAttribute });
  /** The words of that search. */
  readonly query = model("");
  /** The name of the log in a file, such as "Harbour gateway". With it people can save the lines. */
  readonly saveAs = input<string | null>(null);
  /** The zone of the times in that file. */
  readonly timeZone = input<string>();
  /** Reads new lines aloud. Leave it off when more than a few arrive in a minute. */
  readonly live = input<"off" | "polite">("off");
  readonly labels = input<Partial<JsyLogLabels>>({});
  readonly reviewRequested = output<JsyLogReview>();

  protected readonly words = injectLabels(
    "log",
    {
      region: "Log",
      pause: "Pause",
      resume: "Follow again",
      resumeAndClear: "Clear the selection and follow again",
      following: "New lines appear as they arrive",
      paused: (newEntries) =>
        newEntries
          ? `Paused, ${counted(newEntries)} new ${newEntries === 1 ? "line" : "lines"}`
          : "Paused",
      expired: (expiredEntries) =>
        `${counted(expiredEntries)} ${expiredEntries === 1 ? "line is" : "lines are"} no longer kept`,
      empty: "No lines",
      select: ({ source, message }) => `Select ${source} ${message}`,
      review: (count, hidden) =>
        `Review ${counted(count)} selected${hidden ? `, ${counted(hidden)} not shown` : ""}`,
      clear: "Clear the selection",
      save: "Save all lines",
      saveShown: "Save the lines on show",
      file: ({ name, from, to, timeZone, lines, kept, expired }) =>
        [
          name,
          `${from} to ${to}`,
          timeZone && `Time zone ${timeZone}`,
          `${lines === kept ? "" : `${counted(lines)} of `}${counted(kept)} lines`,
          expired && `${counted(expired)} earlier lines are no longer kept`,
        ]
          .filter(Boolean)
          .join(`\n`),
      ...ROW_FIND_WORDS,
      search: "Search the log",
    },
    this.labels,
  );

  protected readonly none: ReadonlySet<number> = new Set();
  protected readonly latest = computed(() => readLog(this.snapshot()));
  private readonly stream = computed(() => this.latest().streamId);
  /** What someone reads now, while new lines continue to arrive. */
  protected readonly held = linkedSignal<JsyLogSnapshot | null>(() => {
    this.stream();
    return null;
  });
  protected readonly log = computed(() => this.held() ?? this.latest());
  private readonly matched = linkedSignal<
    { log: JsyLogSnapshot; matches: LogFilter | null },
    LogMatches | null
  >({
    source: () => ({ log: this.log(), matches: this.matches() }),
    computation: ({ log, matches }, previous) =>
      matches && matchLines(log, matches, previous?.value ?? undefined),
  });
  protected readonly view = computed(() => this.matched() ?? allLines(this.log()));
  protected readonly count = computed(() => this.view().length);
  private readonly finder = rowSearch<JsyLogLine>(
    ({ time, source, message }) => `${time} ${source} ${message}`,
  );
  protected readonly sought = computed(() => (this.searchable() ? this.query() : ""));
  /** What the search looks for among the lines on show. */
  private readonly wanted = computed<LogFilter | null>(() => {
    const sought = this.finder(this.sought());
    const matches = this.matches();
    return sought && matches ? (line) => matches(line) && sought(line) : sought;
  });
  protected readonly found = linkedSignal<
    { log: JsyLogSnapshot; wanted: LogFilter | null },
    LogMatches | null
  >({
    source: () => ({ log: this.log(), wanted: this.wanted() }),
    computation: ({ log, wanted }, previous) =>
      wanted && matchLines(log, wanted, previous?.value ?? undefined),
  });
  /** The number of the line to which the search has gone. */
  protected readonly current = linkedSignal<number | null>(() => {
    this.stream();
    this.wanted();
    return null;
  });
  protected readonly at = computed(() => {
    const found = this.found();
    const current = this.current();
    if (!found || current === null) return 0;
    const place = found.find(current);
    return place < found.length && found.number(place) === current ? place + 1 : 0;
  });
  protected readonly currentText = computed(() => {
    const line = this.rows().find(({ sequence }) => sequence === this.current())?.line;
    return line ? `${line.time} ${line.source} ${line.message}` : "";
  });
  protected readonly forgotten = computed(() => this.latest().total - this.latest().entries.length);
  protected readonly ticked = linkedSignal<ReadonlySet<number>>(() => {
    this.held();
    this.selectable();
    return this.none;
  });
  protected readonly chosen = computed(() => logReview(this.log(), this.view(), this.ticked()));

  private readonly window = new RowWindow({
    count: this.count,
    fresh: () => [this.held(), this.view()],
    following: () => !this.held(),
    rows: () => Array.from(this.viewport().nativeElement.querySelectorAll(".jsy-log__entry")),
    view: () => {
      const box = this.viewport().nativeElement;
      const { top } = box.getBoundingClientRect();
      return { top, bottom: top + box.clientHeight };
    },
    content: () => this.viewport().nativeElement,
    origin: () => {
      const box = this.viewport().nativeElement;
      return box.getBoundingClientRect().top - box.scrollTop;
    },
    scroll: (by) => {
      const box = this.viewport().nativeElement;
      box.scrollTop += by;
      this.seenTop = box.scrollTop;
    },
    leaving: (first, last) => {
      // The box with the focus leaves the page. The log takes the focus, so the keys still work.
      const box = this.viewport().nativeElement;
      const active = box.ownerDocument.activeElement?.closest(".jsy-log__entry");
      if (!active || !box.contains(active)) return;
      const focused = this.view().find(this.focused() ?? 0);
      if (focused < first || focused >= last) box.focus({ preventScroll: true });
    },
  });
  protected readonly range = this.window.range;
  protected readonly rows = computed(() => {
    const { first, last } = this.range();
    return logRows(this.log(), this.view(), first, last);
  });
  private readonly zone = injectZone();
  private readonly focused = signal<number | null>(null);
  private readonly withShift = injectShiftPress();
  private readonly drawNow = injectDrawNow();
  protected readonly stop = computed(() => {
    const rows = this.rows();
    const focused = this.focused();
    return rows.some(({ sequence }) => sequence === focused) ? focused : rows.at(-1)?.sequence;
  });

  private readonly viewport = viewChild.required<ElementRef<HTMLElement>>("viewport");
  /** Paused by reading and not by the button, so the end of the log starts it again. */
  private reading = false;
  private measured = false;
  /** The width for which the lines were measured. */
  private width = 0;
  private seenTop = 0;
  private marked: number | null = null;
  /** The last lines are about to be drawn. They can be higher than the space that stood for them. */
  private ending = false;

  constructor() {
    const stopped = new AbortController();
    inject(DestroyRef).onDestroy(() => stopped.abort());
    // These events come many times a second. In the template each of them would draw all rows again.
    afterNextRender(() => {
      const box = this.viewport().nativeElement;
      const options = { passive: true, signal: stopped.signal };
      box.addEventListener("scroll", () => this.scrolled(), options);
      box.addEventListener("wheel", (event) => event.deltaY < 0 && this.read(), options);
      let finger = 0;
      const place = (event: TouchEvent) => event.touches[0]?.clientY ?? 0;
      box.addEventListener("touchstart", (event) => (finger = place(event)), options);
      box.addEventListener("touchmove", (event) => place(event) > finger && this.read(), options);
      box.ownerDocument.addEventListener(
        "selectionchange",
        () => !this.held() && this.selecting() && this.pause(true),
        options,
      );
      const observer = new ResizeObserver(() => this.measure());
      observer.observe(box);
      stopped.signal.addEventListener("abort", () => observer.disconnect());
    });
    afterRenderEffect(() => {
      const { length } = this.rows();
      // The marks of a search can break a line anew, and then the end lies elsewhere.
      this.wanted();
      if (this.held()) return;
      if (length && !this.measured) untracked(() => this.measure());
      this.follow();
    });
    afterRenderEffect(() => {
      this.window.settle();
      if (!this.ending) return;
      this.ending = false;
      this.follow();
      untracked(() => this.goOn());
    });
    afterRenderEffect(() => {
      this.matches();
      untracked(() => this.held() && this.window.follow());
    });
  }

  protected pause(reading: boolean) {
    if (this.held()) return;
    this.reading = reading;
    this.window.start.set(this.range().first);
    this.held.set(this.latest());
  }

  protected resume() {
    // The selected words are about to scroll away.
    if (this.selecting()) this.viewport().nativeElement.ownerDocument.getSelection()?.empty();
    this.held.set(null);
  }

  // Only the log moves. New lines never move the page or take the focus.
  private follow() {
    const box = this.viewport().nativeElement;
    box.scrollTop = box.scrollHeight;
    this.seenTop = box.scrollTop;
  }

  private read() {
    const box = this.viewport().nativeElement;
    if (!this.held() && box.scrollHeight > box.clientHeight) this.pause(true);
  }

  private scrolled() {
    const box = this.viewport().nativeElement;
    // Lines of another height can move the log, and a browser tells that before the new width.
    if (box.clientWidth !== this.width) this.measure();
    const down = box.scrollTop > this.seenTop;
    this.seenTop = box.scrollTop;
    const end = box.scrollHeight - box.clientHeight - box.scrollTop <= 1;
    if (!this.held()) {
      if (end) return;
      this.pause(true);
    } else if (end && down && this.goOn()) return;
    // Also the first movement can be a jump past the drawn rows.
    this.window.follow();
  }

  /** Whoever only read further up and is back at the end follows again. */
  private goOn() {
    if (!this.held() || !this.reading || this.ticked().size || this.busy()) return false;
    this.resume();
    return true;
  }

  /** Someone marks words or moves between the boxes. */
  private busy() {
    const box = this.viewport().nativeElement;
    const active = box.ownerDocument.activeElement;
    return this.selecting() || (active !== box && box.contains(active));
  }

  private selecting() {
    const box = this.viewport().nativeElement;
    const selection = box.ownerDocument.getSelection();
    return (
      !!selection?.rangeCount &&
      !selection.isCollapsed &&
      selection.getRangeAt(0).intersectsNode(box)
    );
  }

  private measure() {
    // A log in a closed tab has no size yet.
    if (!this.window.resize()) return;
    this.measured = true;
    this.width = this.viewport().nativeElement.clientWidth;
    if (!this.held()) this.follow();
  }

  protected press(event: KeyboardEvent) {
    // The way back leads to this line, also when the page is not drawn yet.
    if (event.key === "Tab") return this.drawNow();
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target as HTMLElement;
    if (target === this.viewport().nativeElement) {
      if (["ArrowUp", "PageUp", "Home"].includes(event.key)) this.read();
      if ((event.key === "Home" || event.key === "End") && this.held() && !event.shiftKey) {
        event.preventDefault();
        this.jump(event.key === "End");
      }
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const row = target.closest(".jsy-log__entry");
    const next = event.key === "ArrowDown" ? row?.nextElementSibling : row?.previousElementSibling;
    next?.querySelector("input")?.focus();
  }

  /** To the first or the last line at once, without drawing all the rows on the way. */
  private jump(end: boolean) {
    const box = this.viewport().nativeElement;
    const before = this.range();
    this.window.draw(end ? this.count() - 1 : 0);
    this.ending = end && this.range() !== before;
    box.scrollTop = end ? box.scrollHeight : 0;
    // The event of this movement can come after the new rows, and then it looks like none.
    if (end && !this.ending) this.goOn();
  }

  /** To the next line that the search found, seen from the last one or from what can be read now. */
  protected seek(step: 1 | -1) {
    const found = this.found();
    if (!found?.length) return;
    this.pause(false);
    // The end of the log can hold the match, and following would take it away again.
    this.reading = false;
    const view = this.view();
    const seen = this.window.visible();
    const edge = seen ? view.number(step > 0 ? seen.first : seen.last) : this.log().total;
    const number = found.number(nextPlace(found, this.current() ?? edge - step, step));
    this.current.set(number);
    this.window.show(view.find(number), "reading");
  }

  /** Writes the lines on show, or every line that is kept, also what came since the pause. */
  protected save(shown: boolean) {
    const log = shown ? this.log() : this.latest();
    const { length: kept } = log.entries;
    const view = this.view();
    saveFile(
      logFile({
        name: this.saveAs() ?? "",
        lines: shown
          ? logRows(log, view, 0, view.length).map(({ line }) => line)
          : log.entries.slice(),
        kept,
        expired: log.total - kept,
        timeZone: this.timeZone() ?? this.zone(),
        about: this.words().file,
      }),
    );
  }

  protected enter(sequence: number) {
    this.focused.set(sequence);
    this.pause(true);
  }

  /** Shift gives every line since the last tick the same state. */
  protected tick(event: MouseEvent, sequence: number) {
    this.pause(true);
    const next = new Set(this.ticked());
    const on = !next.has(sequence);
    const from = this.withShift(event) && next.size ? (this.marked ?? sequence) : sequence;
    const view = this.view();
    const last = Math.max(from, sequence);
    for (let index = view.find(Math.min(from, sequence)); index < view.length; index += 1) {
      const number = view.number(index);
      if (number > last) break;
      if (on) next.add(number);
      else next.delete(number);
    }
    this.marked = sequence;
    this.ticked.set(next);
  }

  protected review() {
    const { entries } = this.chosen();
    if (entries.length) this.reviewRequested.emit({ streamId: this.log().streamId, entries });
  }
}
