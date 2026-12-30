import { JsySelection } from "@24vlh/jsy-angular";
import type {
  JsyOutcomeItem,
  JsyOutcomeRequest,
  JsyOutcomeSnapshot,
  JsyReviewSnapshot,
} from "@24vlh/jsy-angular/operations";
import { computed, DestroyRef, Injectable, inject, signal } from "@angular/core";

const WANTED = 15;
const stations = [
  { id: "bay", label: "North Bay", interval: 60, measures: "wind" },
  { id: "pier", label: "East Pier", interval: 30, measures: "the tide" },
  { id: "point", label: "West Point", interval: 60, measures: "waves" },
  { id: "inlet", label: "South Inlet", interval: 30, measures: "water temperature" },
];

type State = "sending" | "applied" | "refused" | "unknown";

const states: Record<State, Omit<JsyOutcomeItem, "id" | "label">> = {
  sending: {
    status: "Sending",
    tone: "running",
    progress: { label: "Waiting for an answer", max: 1 },
  },
  applied: { status: "Every 15 minutes", tone: "positive" },
  refused: {
    status: "Refused",
    tone: "negative",
    detail: "The station was busy.",
    action: "retry",
  },
  unknown: {
    status: "Unknown",
    tone: "waiting",
    detail: "No answer. The station may have the change.",
    action: "inspect",
  },
};

/** The timers stand for the stations. */
@Injectable()
export class StationRolloutService {
  private readonly stations = signal(stations);
  readonly query = signal("");
  readonly selection = signal(JsySelection.none);
  readonly activeId = signal<string | null>(null);
  readonly active = computed(() => this.stations().find(({ id }) => id === this.activeId()));
  readonly items = computed(() => {
    const words = this.query().trim().toLowerCase();
    return this.stations()
      .filter(({ label }) => label.toLowerCase().includes(words))
      .map(({ id, label, interval }) => ({
        id,
        label,
        detail: `Every ${interval} min`,
        disabledReason: interval === WANTED ? "Nothing to change" : undefined,
      }));
  });
  /** Also the stations that the search hides. */
  readonly chosen = computed(() =>
    this.stations()
      .map(({ id }) => id)
      .filter((id) => this.selection().has(id)),
  );
  readonly plan = computed<JsyReviewSnapshot>(() => ({
    reviewId: 1,
    ...this.planFor(this.chosen()),
  }));

  private readonly report = signal({ revision: 0, states: new Map<string, State>() });
  private timer?: ReturnType<typeof setTimeout>;

  readonly results = computed<JsyOutcomeSnapshot | null>(() => {
    const { revision, states: found } = this.report();
    if (!found.size) return null;
    return {
      target: "Stations",
      attemptId: "1",
      revision,
      items: stations.flatMap(({ id, label }) => {
        const state = found.get(id);
        return state ? [{ id, label, ...states[state] }] : [];
      }),
    };
  });
  readonly summary = computed(() => {
    const all = [...this.report().states.values()];
    if (all.includes("sending")) return "Sending the change";
    const done = all.filter((state) => state === "applied").length;
    return `${done} of ${all.length} ${all.length === 1 ? "station" : "stations"} changed`;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  planFor(ids: readonly string[]) {
    const rows = this.stations().filter(({ id }) => ids.includes(id));
    return {
      target: `${rows.length} ${rows.length === 1 ? "station" : "stations"}`,
      changes: rows.map(({ label, interval }) => ({
        label,
        current: `Every ${interval} min`,
        proposed: `Every ${WANTED} min`,
      })),
      consequences: ["The batteries have to be changed more often."],
    };
  }

  /** The first round shows every result. The second one always works. */
  send(ids: readonly string[]) {
    const again = this.report().states.size > 0;
    this.set(ids, () => "sending");
    this.timer = setTimeout(() => {
      this.set(ids, (id) =>
        again || id === "bay" ? "applied" : id === "point" ? "unknown" : "refused",
      );
    }, 800);
  }

  /** Read the setting of the station. Sending it again without looking could do harm. */
  check({ itemId }: JsyOutcomeRequest) {
    this.set([itemId], () => "applied");
  }

  reset() {
    clearTimeout(this.timer);
    this.report.set({ revision: 0, states: new Map() });
    this.selection.set(JsySelection.none);
  }

  private set(ids: readonly string[], state: (id: string) => State) {
    this.stations.update((all) =>
      all.map((station) =>
        ids.includes(station.id) && state(station.id) === "applied"
          ? { ...station, interval: WANTED }
          : station,
      ),
    );
    this.report.update(({ revision, states }) => ({
      revision: revision + 1,
      states: new Map([...states, ...ids.map((id) => [id, state(id)] as const)]),
    }));
  }
}
