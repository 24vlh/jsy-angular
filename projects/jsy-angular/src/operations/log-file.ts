import type { JsyLogFileAbout } from "../labels";
import { timeOf } from "../time-state";
import type { JsyLogLine } from "./log-state";

const QUARTER = 900_000;
const TAB = `\t`;
const LINE = `\n`;

/** Writes a moment as a clock in this zone shows it, with its distance from UTC. */
export function momentsIn(timeZone: string | undefined) {
  const clock = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" });
  // A zone changes its distance only at a full quarter of an hour. Asking for each line is slow.
  const known = new Map<number, number>();
  const minutes = (time: number) => {
    const quarter = Math.floor(time / QUARTER);
    let distance = known.get(quarter);
    if (distance === undefined) {
      const name = clock.formatToParts(time).find(({ type }) => type === "timeZoneName")?.value;
      const [, sign, hours, rest] = /([+-])([0-9]{2}):([0-9]{2})/.exec(name ?? "") ?? [];
      distance = sign ? (sign === "-" ? -1 : 1) * (Number(hours) * 60 + Number(rest)) : 0;
      known.set(quarter, distance);
    }
    return distance;
  };
  const two = (number: number) => String(number).padStart(2, "0");
  return (time: number) => {
    const distance = minutes(time);
    const local = new Date(time + distance * 60_000).toISOString().slice(0, -1);
    const far = Math.abs(distance);
    return `${local}${distance < 0 ? "-" : "+"}${two(Math.floor(far / 60))}:${two(far % 60)}`;
  };
}

interface LogFileInput {
  readonly name: string;
  readonly lines: readonly JsyLogLine[];
  readonly kept: number;
  readonly expired: number;
  readonly timeZone: string | undefined;
  readonly about: (about: JsyLogFileAbout) => string;
}

/** The lines as text, one below the other, with tabs between time, source and message. */
export function logFile({ name, lines, kept, expired, timeZone, about }: LogFileInput) {
  const zone = timeZone ?? new Intl.DateTimeFormat().resolvedOptions().timeZone;
  const write = momentsIn(zone);
  let exact = true;
  const times = lines.map(({ time, moment }) => {
    const known = timeOf(moment);
    if (known === null) exact = false;
    return known === null ? time : write(known);
  });
  const from = times[0] ?? "";
  const to = times.at(-1) ?? "";
  const head = about({
    name,
    from,
    to,
    // Only the application knows where a time that came as text was read.
    timeZone: exact ? zone : timeZone,
    lines: lines.length,
    kept,
    expired,
  });
  // Another line of the same message stands below its first one.
  const more = LINE + TAB + TAB;
  const rows = lines.map(({ source, message }, index) =>
    [times[index], source, message.replaceAll(/\r?\n/g, more)].join(TAB),
  );
  const notes = head.split(LINE).map((note) => `# ${note}`);
  // A file name has no colons, and the seconds are enough to tell two files apart.
  const place = (time: string) => time.slice(0, 19).replace("T", "_").replaceAll(":", "-");
  return {
    name: `${exact && from ? [name, place(from), place(to)].join("_") : name}.txt`,
    content: [...notes, ...rows, ""].join(LINE),
  };
}
