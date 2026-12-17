const stations = [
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
const labels = { station: "station", level: "level", reports: "reports" };
const size = 4;

export type Sort = { field: keyof typeof labels; direction: "ascending" | "descending" };
export type Query = { term: string; sort: Sort; page: number };
export type Request = Query & { id: number };

function read(query: Query) {
  const { term, sort, page } = query;
  const { field, direction } = sort;
  const filtered = stations.filter((row) => row.station.toLowerCase().includes(term.toLowerCase()));
  filtered.sort((a, b) => {
    const order =
      field === "station" ? a.station.localeCompare(b.station, "en") : a[field] - b[field];
    return direction === "ascending" ? order : -order;
  });
  const total = filtered.length;
  const pages = Array.from({ length: Math.ceil(total / size) }, (_, i) => i + 1);
  const start = (page - 1) * size;
  const rows = filtered.slice(start, start + size);
  const scope = term ? `“${term}”` : "All stations";
  const summary = total
    ? `${scope} · ${start + 1}–${start + rows.length} of ${total}`
    : `No stations match ${scope}. Clear the search or try another name.`;
  return {
    term,
    rows,
    snapshot: {
      summary,
      description: total ? `Sorted by ${labels[field]}, ${direction}` : "",
      total,
      sort,
      page,
      pages,
      previous: page > 1 ? page - 1 : null,
      next: page < pages.length ? page + 1 : null,
    },
  };
}

export class StationResults {
  displayed = read({ term: "", sort: { field: "station", direction: "ascending" }, page: 1 });
  state: { kind: "ready" } | { kind: "loading" | "failed"; request: Request; message: string } = {
    kind: "ready",
  };
  term = "";
  reply = "normal";
  changed: () => void = () => {};
  sequence = 0;
  timers = new Set<ReturnType<typeof setTimeout>>();

  view() {
    return { ...this.displayed, draft: this.term, state: this.state, reply: this.reply };
  }

  edit(value: string) {
    this.term = value;
    this.changed();
  }

  chooseReply(value: string) {
    this.reply = value;
    this.changed();
  }

  search(value: string) {
    this.load({ term: value.trim(), page: 1, sort: this.displayed.snapshot.sort });
  }

  sort(field: string) {
    if (!Object.hasOwn(labels, field)) return;
    const previous =
      this.state.kind === "loading" && this.state.request.term === this.displayed.term
        ? this.state.request.sort
        : this.displayed.snapshot.sort;
    const descending = field === previous.field && previous.direction === "ascending";
    this.load({
      term: this.displayed.term,
      page: 1,
      sort: { field: field as Sort["field"], direction: descending ? "descending" : "ascending" },
    });
  }

  page(page: number) {
    const { snapshot, term } = this.displayed;
    if (!snapshot.pages.includes(page) || snapshot.page === page) return;
    this.load({ term, page, sort: snapshot.sort });
  }

  load({ term, page, sort }: Query) {
    const request = { term, page, sort, id: ++this.sequence };
    const target = `page ${page}${term ? ` for “${term}”` : ""} by ${labels[sort.field]}, ${sort.direction}`;
    const mode = this.reply;
    this.reply = "normal";
    this.term = term;
    this.state = { kind: "loading", request, message: `Loading ${target}…` };
    this.changed();
    const timer = setTimeout(
      () => {
        this.timers.delete(timer);
        if (request.id !== this.sequence) return;
        if (mode === "fail") {
          this.state = {
            kind: "failed",
            request,
            message: `Could not load ${target}.`,
          };
        } else {
          this.displayed = read(request);
          this.state = { kind: "ready" };
        }
        this.changed();
      },
      mode === "slow" ? 6000 : 450,
    );
    this.timers.add(timer);
  }

  retry(request: Request) {
    if (this.state.kind === "failed" && this.state.request === request) this.load(request);
  }

  cancel(request: Request) {
    if (this.state.kind !== "loading" || this.state.request !== request) return;
    this.sequence++;
    if (this.term === request.term) this.term = this.displayed.term;
    this.state = { kind: "ready" };
    this.changed();
  }

  dispose() {
    this.sequence++;
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
  }
}
