import { type Places, placeIn } from "../row-range";
import type { JsyStatusTone } from "./status";

/** One line. Its time is text, because a log may count in hours, steps or ticks. */
export interface JsyLogLine {
  readonly time: string;
  readonly source: string;
  readonly message: string;
  /** When it happened. A saved file then holds the whole moment with its time zone. */
  readonly moment?: Date | string | number;
  /** "warning" and "negative" mark the line. Its words still say what is wrong. */
  readonly tone?: JsyStatusTone;
}

/** The lines still kept, oldest first. An array fits. Never change it in place. */
export type JsyLogLines = Pick<readonly JsyLogLine[], "length" | "at" | "slice">;

export interface JsyLogSnapshot {
  /** Give another ID when the source changes or the log starts again. */
  readonly streamId: string;
  /** Lines since the stream began, also those no longer kept. */
  readonly total: number;
  readonly entries: JsyLogLines;
}

/** A line with its number in the stream. The first one is 1. */
export interface JsyLogEntry extends JsyLogLine {
  readonly sequence: number;
}

export interface JsyLogReview {
  readonly streamId: string;
  readonly entries: readonly JsyLogEntry[];
}

/** A part of a list that only grows at its end, so a view of it never changes and costs nothing. */
export class LogLines implements JsyLogLines {
  readonly store: JsyLogLine[];
  readonly from: number;
  readonly length: number;

  constructor(store: JsyLogLine[] = [], from = 0, length = store.length - from) {
    this.store = store;
    this.from = from;
    this.length = length;
  }

  at(index: number) {
    const place = index < 0 ? index + this.length : index;
    return place >= 0 && place < this.length ? this.store[this.from + place] : undefined;
  }

  slice(start = 0, end = this.length) {
    const place = (index: number) =>
      this.from + Math.min(this.length, Math.max(0, index < 0 ? index + this.length : index));
    return this.store.slice(place(start), place(end));
  }
}

export interface LogStream extends JsyLogSnapshot {
  readonly entries: LogLines;
}

export function appendLines(
  log: LogStream,
  lines: readonly JsyLogLine[],
  capacity: number,
): LogStream {
  let { store, from } = log.entries;
  for (const line of lines.slice(-capacity)) store.push(line);
  const length = Math.min(capacity, store.length - from);
  from = store.length - length;
  // Moving the kept lines at every batch would cost more than drawing them.
  if (from > capacity / 4 + 1000) {
    store = store.slice(from);
    from = 0;
  }
  return {
    streamId: log.streamId,
    total: log.total + lines.length,
    entries: new LogLines(store, from, length),
  };
}

/** An array is a log without a history. A wrong total never hides a line. */
export function readLog(given: JsyLogSnapshot | readonly JsyLogLine[]): JsyLogSnapshot {
  if (!("streamId" in given)) return { streamId: "", total: given.length, entries: given };
  const { streamId, total, entries } = given;
  if (Number.isSafeInteger(total) && total >= entries.length) return given;
  return { streamId, total: entries.length, entries };
}

const firstNumber = ({ total, entries }: JsyLogSnapshot) => total - entries.length + 1;

export interface LogMatches extends Places {
  readonly streamId: string;
  readonly matches: (line: JsyLogLine) => boolean;
  /** How far the stream was read. */
  readonly seen: number;
  readonly numbers: number[];
  readonly from: number;
}

export function allLines(log: JsyLogSnapshot): Places {
  const first = firstNumber(log);
  const { length } = log.entries;
  return {
    length,
    number: (index) => first + index,
    find: (number) => Math.min(length, Math.max(0, number - first)),
  };
}

/** Asks only about lines that came after the last look. */
export function matchLines(
  log: JsyLogSnapshot,
  matches: (line: JsyLogLine) => boolean,
  previous?: LogMatches,
): LogMatches {
  const { streamId, total, entries } = log;
  const first = firstNumber(log);
  const known =
    previous &&
    streamId !== "" &&
    previous.streamId === streamId &&
    previous.matches === matches &&
    previous.seen <= total &&
    previous.from + previous.length === previous.numbers.length
      ? previous
      : null;
  let numbers = known?.numbers ?? [];
  let from = known ? placeIn(numbers, first, known.from, numbers.length) : 0;
  for (let number = Math.max(first, (known?.seen ?? 0) + 1); number <= total; number += 1) {
    const line = entries.at(number - first);
    if (line && matches(line)) numbers.push(number);
  }
  if (from > 1000 && from > numbers.length / 2) {
    numbers = numbers.slice(from);
    from = 0;
  }
  const list = numbers;
  const start = from;
  const length = list.length - start;
  return {
    streamId,
    matches,
    seen: total,
    numbers,
    from,
    length,
    number: (index) => list[start + index],
    find: (number) => placeIn(list, number, start, start + length) - start,
  };
}

export function logRows(log: JsyLogSnapshot, view: Places, first: number, last: number) {
  const start = firstNumber(log);
  const rows: { readonly sequence: number; readonly line: JsyLogLine }[] = [];
  for (let index = first; index < last; index += 1) {
    const sequence = view.number(index);
    const line = log.entries.at(sequence - start);
    if (line) rows.push({ sequence, line });
  }
  return rows;
}

/** Ticked lines in their order. A filter never takes a ticked line out of the review. */
export function logReview(log: JsyLogSnapshot, view: Places, ticked: ReadonlySet<number>) {
  const start = firstNumber(log);
  const entries: JsyLogEntry[] = [];
  let hidden = 0;
  for (const sequence of [...ticked].sort((a, b) => a - b)) {
    const line = log.entries.at(sequence - start);
    if (sequence < start || !line) continue;
    entries.push({ ...line, sequence });
    const index = view.find(sequence);
    if (index >= view.length || view.number(index) !== sequence) hidden += 1;
  }
  return { entries, hidden };
}
