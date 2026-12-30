import type { JsySortState } from "@24vlh/jsy-angular/data";

const STATIONS = [
  { station: "Beacon Bay", level: 1.6, reports: 19 },
  { station: "Breakwater", level: 2.4, reports: 7 },
  { station: "Cedar Bay", level: 0.9, reports: 42 },
  { station: "East Pier", level: 1.8, reports: 12 },
  { station: "Harbour", level: 3.1, reports: 24 },
  { station: "Long Pier", level: 2.1, reports: 61 },
  { station: "North Pier", level: 0.7, reports: 9 },
  { station: "Reef Point", level: 1.2, reports: 120 },
  { station: "South Pier", level: 2.8, reports: 15 },
  { station: "Stone Bay", level: 1.4, reports: 35 },
  { station: "West Pier", level: 1.9, reports: 28 },
];
type Row = (typeof STATIONS)[number];

export const PAGE_SIZE = 4;

export interface StationQuery {
  readonly term: string;
  readonly sort: JsySortState;
  readonly page: number;
}

/** The rows of one page together with the query that they answer. */
export interface StationPage extends StationQuery {
  readonly rows: readonly Row[];
  readonly total: number;
}

export function search(query: StationQuery): StationPage {
  const { term, sort, page } = query;
  const found = STATIONS.filter((row) => row.station.toLowerCase().includes(term.toLowerCase()));
  found.sort((a, b) => {
    const order =
      sort.field === "level" || sort.field === "reports"
        ? a[sort.field] - b[sort.field]
        : a.station.localeCompare(b.station, "en");
    return sort.direction === "ascending" ? order : -order;
  });
  const start = (page - 1) * PAGE_SIZE;
  return { ...query, rows: found.slice(start, start + PAGE_SIZE), total: found.length };
}

/** Stands in for a request to a server. The signal ends a request that nobody waits for. */
export async function loadStations(query: StationQuery, reply: string, signal: AbortSignal) {
  await new Promise((done) => setTimeout(done, reply === "slow" ? 6000 : 450));
  signal.throwIfAborted();
  if (reply === "fail") throw new Error("The stations did not answer.");
  return search(query);
}
