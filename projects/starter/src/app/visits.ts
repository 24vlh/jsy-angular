import { inject, PendingTasks, Service, signal } from "@angular/core";

export interface VisitDraft {
  readonly group: string;
  readonly place: string | null;
  /** Local time at the harbour, such as 2027-03-01T09:00. */
  readonly start: string | null;
  readonly people: number | null;
  readonly note: string;
}

export interface Visit extends VisitDraft {
  readonly id: string;
}

export interface VisitQuery {
  readonly search: string;
  readonly page: number;
  readonly size: number;
  readonly field: string;
  readonly descending: boolean;
}

export const places = ["North basin", "Outer pier", "South quay"];

const groups = ["Tern", "Gannet", "Puffin", "Kittiwake", "Fulmar", "Razorbill", "Guillemot"];
const samples = Array.from({ length: 34 }, (_, index): Visit => {
  const day = String(1 + (index % 28)).padStart(2, "0");
  return {
    id: String(index + 1),
    group: `${groups[index % groups.length]} group ${index + 1}`,
    place: places[index % places.length],
    start: `2027-03-${day}T${index % 2 ? "14:00" : "09:30"}`,
    people: 2 + (index % 9),
    note: "",
  };
});

/** The only file that knows where visits come from. Put a request into each method. */
@Service()
export class Visits {
  private readonly all = signal<readonly Visit[]>(samples);
  private readonly tasks = inject(PendingTasks);

  /** Stands for the way to the server. HttpClient tells Angular by itself that a request runs. */
  private answer(signal?: AbortSignal) {
    const finish = this.tasks.add();
    return new Promise<void>((done, stop) => {
      const timer = setTimeout(done, 150);
      // A newer search stops the one before.
      signal?.addEventListener("abort", () => {
        clearTimeout(timer);
        stop(signal.reason);
      });
    }).finally(finish);
  }

  async find(query: VisitQuery, signal: AbortSignal) {
    await this.answer(signal);
    const text = query.search.trim().toLowerCase();
    const found = this.all().filter((visit) =>
      `${visit.group} ${visit.place}`.toLowerCase().includes(text),
    );
    const key = (visit: Visit) => String(visit[query.field as keyof Visit] ?? "");
    found.sort((a, b) => key(a).localeCompare(key(b), "en", { numeric: true }));
    if (query.descending) found.reverse();
    const first = (query.page - 1) * query.size;
    return { total: found.length, rows: found.slice(first, first + query.size) };
  }

  async read(id: string) {
    await this.answer();
    const visit = this.all().find((item) => item.id === id);
    if (!visit) throw new Error("This visit does not exist.");
    return visit;
  }

  async save(id: string | undefined, draft: VisitDraft): Promise<Visit> {
    await this.answer();
    const visit = { ...draft, id: id ?? crypto.randomUUID() };
    this.all.update((all) => [visit, ...all.filter((item) => item.id !== visit.id)]);
    return visit;
  }

  async remove(id: string) {
    await this.answer();
    this.all.update((all) => all.filter((item) => item.id !== id));
  }
}
