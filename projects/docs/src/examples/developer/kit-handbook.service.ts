import type { JsyDeveloperLink, JsyDeveloperView } from "@24vlh/jsy-angular/operations";
import { Location } from "@angular/common";
import { computed, DestroyRef, Injectable, inject, signal } from "@angular/core";

const pages = [
  "overview",
  "intervals",
  "troubleshooting",
  "setup",
  "inputs",
  "details",
  "import",
  "review",
  "files",
  "sampling",
  "stations",
  "notes",
  "readme",
  "changes",
  "tools",
  "disks",
  "inspector",
  "format",
  "migration",
] as const;
export type Page = (typeof pages)[number];

@Injectable()
export class KitHandbookService {
  private readonly location = inject(Location);
  readonly current = signal<Page>("overview");
  readonly from = signal<Page | null>(null);
  readonly manual = signal(true);
  readonly checked = signal(false);
  readonly name = signal("Harbour");
  readonly disks = signal("1");
  readonly recorded = signal(false);
  readonly expired = signal(false);
  readonly filter = signal("");
  readonly fileFilter = signal("");
  readonly samples = [
    { name: "Harbour", disks: ["Basin", "Pier"] },
    { name: "Shore", disks: [] },
    { name: "Estuary", disk: "Pier", disks: ["Basin"] },
    { name: "Quay", disks: [], pool: "East" },
  ];
  readonly sample = signal(0);
  readonly source = computed(() => JSON.stringify(this.samples[this.sample()], null, 2));
  readonly retained = signal<number | null>(null);
  readonly imported = signal(false);
  readonly issue = signal("");

  choose(index: number) {
    this.sample.set(index);
    this.imported.set(false);
    this.issue.set("");
    this.edit();
  }

  load() {
    const plan = this.samples[this.sample()];
    if (plan.disk !== undefined || plan.pool !== undefined) {
      this.issue.set(
        plan.disk !== undefined
          ? "Conflicting disk fields. Keep only the disks list."
          : "Unsupported pool field. Check the plan format.",
      );
      return;
    }
    this.retained.set(this.sample());
    this.issue.set("");
    this.imported.set(true);
  }

  restore() {
    const index = this.retained();
    if (index === null) return;
    this.choose(index);
    this.load();
  }

  route(manual: boolean) {
    if (this.manual() === manual) return;
    this.manual.set(manual);
    this.edit();
  }
  readonly plan = computed(() =>
    this.manual()
      ? { name: this.name().trim(), disks: this.disks() }
      : this.imported()
        ? {
            name: this.samples[this.sample()].name,
            disks: String(this.samples[this.sample()].disks.length),
          }
        : { name: "", disks: "0" },
  );
  readonly ready = computed(() => this.checked() && !!this.plan().name);
  readonly steps = computed(() => [
    this.link("setup", "1. Choose a route"),
    this.link("inputs", "2. Check inputs"),
    this.manual()
      ? this.link("details", "3. Kit details")
      : this.link("import", "3. Import a plan"),
    this.link("review", "4. Review plan"),
  ]);
  readonly step = computed(() => this.steps().findIndex((link) => link.id === this.current()) + 1);
  readonly files = [
    {
      ...this.link("sampling", "config/sampling.ini"),
      note: "Shorten interval",
      status: "Modified",
    },
    { ...this.link("stations", "config/stations.csv"), note: "List gauges", status: "Unchanged" },
    { ...this.link("notes", "docs/field.md"), note: "Record a gap", status: "Added" },
    { ...this.link("readme", "README.md"), note: "Describe the kit", status: "Unchanged" },
  ];
  readonly visibleFiles = computed(() =>
    this.files.filter((file) =>
      file.label.toLowerCase().includes(this.fileFilter().trim().toLowerCase()),
    ),
  );
  readonly tools = [
    { ...this.link("disks", "Disk list"), note: "Choose storage for each station." },
    { ...this.link("inspector", "Input inspector"), note: "Find missing gauges." },
    { ...this.link("format", "Plan reader"), note: "Inspect the fields in an imported plan." },
    { ...this.link("migration", "Migration report"), note: "Check a missing transfer response." },
  ];
  readonly matches = computed(() => {
    const term = this.filter().trim().toLowerCase();
    return this.tools.filter((tool) => `${tool.label} ${tool.note}`.toLowerCase().includes(term));
  });
  readonly views = computed<readonly JsyDeveloperView<Page>[]>(() => [
    {
      ...this.link("overview", "Handbook", "M8 6h12M8 12h12M8 18h12M3 6h1M3 12h1M3 18h1"),
      groups: [
        {
          id: "chapters",
          label: "Getting started",
          links: [
            this.link("overview", "Overview", "M9 5H5v17h14V5h-4M9 3h6v4H9zM9 12h6m-6 4h4"),
            this.link("intervals", "Sampling intervals", "M1 13H6L10 3L15 21L18 13H23"),
            this.link(
              "troubleshooting",
              "Troubleshooting",
              "M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3l-1 2m0 3h.01",
            ),
          ],
        },
      ],
    },
    {
      ...this.link("setup", "Setup", "M13 6a5 5 0 0 0-5 7L2 19l3 3 6-6a5 5 0 0 0 7-5l-3 3-4-4z"),
      groups: [{ id: "steps", label: "Kit setup", current: "step", links: this.steps() }],
    },
    {
      ...this.link("files", "Files", "M3 5h7l2 3h9v12H3zM3 11h18"),
      groups: [
        {
          id: "config",
          label: "Project files",
          links: [
            this.link("files", "All files"),
            ...(this.current() === "files" ? this.visibleFiles() : this.files),
          ],
        },
      ],
    },
    {
      ...this.link("changes", "Changes", "M8 3h8l4 4v12H8zM15 3v5h5M4 6v16h12M11 12h6m-6 4h4"),
      badge: "2",
    },
    {
      ...this.link("tools", "Tools", "M2 4h20v16H2zM6 9l3 3-3 3m6 0h5"),
      groups: [
        {
          id: "reference",
          label: "Reference",
          links: [
            this.link("tools", "All tools"),
            ...(this.current() === "tools" ? this.matches() : this.tools),
          ],
        },
      ],
    },
  ]);
  readonly selected = computed(() =>
    this.views().find(
      (view) =>
        view.id === this.current() ||
        view.groups?.some((group) => group.links.some((link) => link.id === this.current())),
    ),
  );

  constructor() {
    this.readLocation();
    const remove = this.location.onUrlChange(() => this.readLocation());
    inject(DestroyRef).onDestroy(remove);
  }

  private readLocation() {
    const fragment = this.location.path(true).split("#")[1];
    const destination = pages.find((id) => `kit-${id}` === fragment) ?? "overview";
    if (destination === "details" || destination === "import")
      this.route(destination === "details");
    this.current.set(destination);
    const state = this.location.getState() as { kitReturn?: string } | null;
    this.from.set(
      this.isTool(destination)
        ? (this.steps().find((link) => link.id === state?.kitReturn)?.id ?? null)
        : null,
    );
  }

  href(id: Page) {
    return this.location.prepareExternalUrl(this.path(id));
  }

  private path(id: Page) {
    return `${this.location.path() || "/"}#kit-${id}`;
  }

  private link(id: Page, label: string, icon?: string): JsyDeveloperLink<Page> {
    return { id, label, href: this.href(id), icon };
  }

  private isTool(id: Page) {
    return id === "tools" || this.tools.some((link) => link.id === id);
  }

  go(id: Page, event?: MouseEvent) {
    if (event) {
      if (
        event.defaultPrevented ||
        event.button ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.shiftKey
      )
        return;
      event.preventDefault();
    }
    if (this.current() === id) return;
    const tool = this.isTool(id);
    const kitReturn = tool ? (this.step() ? this.current() : this.from()) : null;
    this.location.go(this.path(id), "", { ...(this.location.getState() as object), kitReturn });
  }

  edit() {
    this.recorded.set(false);
    this.expired.set(false);
  }

  expire() {
    this.recorded.set(false);
    this.checked.set(false);
    this.expired.set(true);
  }

  record() {
    if (this.ready()) this.recorded.set(true);
  }
}
