import type { JsySelectionItem } from "@24vlh/jsy-angular/data";
import { Injectable, signal } from "@angular/core";

export interface ArchiveRecord extends JsySelectionItem {
  readonly reading: string;
}

const record = (id: string, label: string, reading: string, disabledReason?: string) =>
  ({ id, label, detail: id, reading, disabledReason }) satisfies ArchiveRecord;

const FIRST: readonly ArchiveRecord[] = [
  record("B12", "Basin log", "North gauge · 1.4 m"),
  record("B24", "Basin log", "South gauge · 1.6 m"),
  record("P08", "Pier survey", "East gauge · 1.8 m"),
  record("R19", "Reef survey", "Archive copy · 2.2 m", "View only"),
];
const SECOND = [
  ...FIRST.filter(({ id }) => id !== "B24"),
  record("C31", "Cove log", "New gauge · 1.3 m"),
];

@Injectable()
export class ArchiveDeskService {
  private readonly current = signal(FIRST);
  readonly records = this.current.asReadonly();

  /** Stands in for a request. It returns the records that left the archive. */
  async refresh() {
    await new Promise((done) => setTimeout(done, 800));
    const before = this.current();
    const next = before === FIRST ? SECOND : FIRST;
    this.current.set(next);
    return before.filter((item) => !next.includes(item)).map((item) => item.id);
  }
}
