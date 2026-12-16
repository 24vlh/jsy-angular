// Sample data and application decisions shared by the two report desks.
function record(id, label, reading, disabled = false) {
  return {
    id,
    label,
    reading,
    disabled,
    detail: disabled ? `${id} · View only` : id,
    selectLabel: `Select ${label} ${id}${disabled ? " (view only)" : ""}`,
    inspectLabel: `Inspect ${label} ${id}`,
  };
}

const basin = record("B12", "Basin log", "North gauge · 1.4 m");
const pier = record("P08", "Pier survey", "East gauge · 1.8 m");
const bridge = record("R04", "Bridge survey", "Upper gauge · 1.1 m");
const mill = record("M03", "Mill log", "Lower gauge · 0.9 m");
const editions = {
  Coast: [
    [
      basin,
      record("B24", "Basin log", "South gauge · 1.6 m"),
      pier,
      record("R19", "Reef survey", "Archive copy · 2.2 m", true),
    ],
    [
      pier,
      record("B12", "Basin log", "Merged gauges · 1.5 m"),
      record("C31", "Cove log", "New gauge · 1.3 m"),
    ],
  ],
  River: [
    [bridge, mill, record("G17", "Gate log", "Lock gauge · 0.8 m")],
    [mill, bridge],
  ],
};

export function describeCounts({ visible, checked, hidden }) {
  return `${visible} shown · ${checked} selected · ${hidden} hidden by filter`;
}

export class RecordDesk {
  archive = "Coast";
  query = "";
  edition = 0;
  revision = 0;
  checked = new Set();
  activeId = basin.id;
  pending = false;
  message = "";
  changed = () => {};
  request = 0;
  timers = new Set();

  get rows() {
    return editions[this.archive][this.edition];
  }

  view() {
    const filter = this.query.trim().toLowerCase();
    const items = this.rows.filter((row) =>
      `${row.label} ${row.id}`.toLowerCase().includes(filter),
    );
    return {
      archive: this.archive,
      query: this.query,
      pending: this.pending,
      message: this.message,
      snapshot: {
        revision: this.revision,
        items,
        checkedIds: [...this.checked],
        activeId: this.activeId,
      },
      inspected: this.rows.find((row) => row.id === this.activeId),
      selected: this.rows.filter((row) => this.checked.has(row.id)),
    };
  }

  update(message = "") {
    this.message = message;
    this.revision++;
    this.changed();
  }

  filter(query) {
    this.query = query;
    this.update();
  }

  open(archive) {
    if (!Object.hasOwn(editions, archive) || archive === this.archive) return;
    this.request++;
    this.pending = false;
    this.archive = archive;
    this.edition = 0;
    this.query = "";
    this.checked.clear();
    this.activeId = this.rows[0].id;
    this.update(`${archive} opened. Selection cleared.`);
  }

  inspect({ revision, id }) {
    if (revision !== this.revision || !this.view().snapshot.items.some((row) => row.id === id))
      return;
    this.activeId = id;
    this.update();
  }

  change(action, { revision, ids }) {
    if (revision !== this.revision) return;
    if (this.pending) {
      this.update("Selection unchanged. Try again after the refresh.");
      return;
    }
    const { items } = this.view().snapshot;
    const visible = new Set(items.map((item) => item.id));
    const eligible = new Set(items.filter((item) => !item.disabled).map((item) => item.id));
    if (action === "clear") {
      if (!ids.every((id) => this.checked.has(id) && !visible.has(id))) return;
      for (const id of ids) this.checked.delete(id);
    } else {
      if (!ids.every((id) => eligible.has(id))) return;
      for (const id of ids) {
        if (action === "toggle" && this.checked.has(id)) this.checked.delete(id);
        else this.checked.add(id);
      }
    }
    this.update();
  }

  toggle({ revision, id }) {
    this.change("toggle", { revision, ids: [id] });
  }

  refresh() {
    if (this.pending) return;
    const request = ++this.request;
    this.pending = true;
    this.update();
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      if (request !== this.request) return;
      this.pending = false;
      const before = this.rows;
      this.edition = 1 - this.edition;
      const merge = this.archive === "Coast" && this.edition === 1;
      const canonical = (id) => (merge && id === "B24" ? "B12" : id);
      const next = new Map(this.rows.map((row) => [row.id, row]));
      const retired = before.filter((row) => !next.has(canonical(row.id))).map((row) => row.id);
      this.checked = new Set(
        [...this.checked].map(canonical).filter((id) => next.has(id) && !next.get(id).disabled),
      );
      const active = canonical(this.activeId);
      this.activeId = next.has(active) ? active : null;
      const note = merge ? "B24 merged into B12. " : "";
      this.update(
        note + (retired.length ? `${retired.join(", ")} left the archive.` : "Records refreshed."),
      );
    }, 2200);
    this.timers.add(timer);
  }

  dispose() {
    this.request++;
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
  }
}
