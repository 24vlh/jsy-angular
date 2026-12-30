import { DestroyRef, Injectable, inject, signal } from "@angular/core";

export interface Folder {
  readonly id: string;
  readonly name: string;
  readonly place: string;
  readonly target: string;
  readonly state: "copied" | "copying" | "stopped" | "never" | "offline";
  readonly note: string;
  readonly progress: number;
}

const folder = (id: string, name: string, place: string, target: string) =>
  ({ id, name, place, target, state: "copied", note: "Copied today", progress: 0 }) as const;

@Injectable()
export class FolderCopiesService {
  private readonly saved = signal<readonly Folder[]>([
    folder("reports", "Daily reports", "Readings / Daily", "Archive disk"),
    {
      ...folder("photos", "Station photos", "Pictures / Stations", "Archive disk"),
      note: "Copied yesterday",
    },
    {
      ...folder("charts", "Water level charts", "Readings / Charts", "Travel disk"),
      state: "offline",
      note: "Disk not connected",
    },
    {
      ...folder("gauges", "Gauge settings", "Gauges / Settings", "Archive disk"),
      state: "never",
      note: "Never copied",
    },
  ]);
  readonly folders = this.saved.asReadonly();
  readonly message = signal("");
  private readonly copies = new Map<string, ReturnType<typeof setInterval>>();
  private added = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      for (const timer of this.copies.values()) clearInterval(timer);
    });
  }

  add(name: string, target: string) {
    const next = folder(`added-${++this.added}`, name, "New folder", target);
    this.saved.update((all) => [...all, { ...next, state: "never", note: "Never copied" }]);
    this.message.set(`Added ${name}.`);
  }

  remove({ id, name }: Folder) {
    this.finish(id);
    this.saved.update((all) => all.filter((item) => item.id !== id));
    this.message.set(`Removed ${name} from the list.`);
  }

  toggle({ id, name, state }: Folder) {
    if (state === "offline") return;
    if (state === "copying") {
      this.finish(id);
      this.change(id, { state: "stopped", note: "Stopped before the end" });
      this.message.set(`Stopped copying ${name}.`);
      return;
    }
    this.change(id, { state: "copying", note: "Copying", progress: 0 });
    this.copies.set(
      id,
      setInterval(() => this.step(id), 900),
    );
    this.message.set(`Copying ${name}.`);
  }

  private step(id: string) {
    const item = this.saved().find((entry) => entry.id === id);
    if (!item) return;
    const progress = item.progress + 20;
    this.change(id, { progress, note: `Copying, ${progress} %` });
    if (progress < 100) return;
    this.finish(id);
    this.change(id, { state: "copied", note: "Copied just now" });
    this.message.set(`${item.name} is copied.`);
  }

  private finish(id: string) {
    clearInterval(this.copies.get(id));
    this.copies.delete(id);
  }

  private change(id: string, part: Partial<Folder>) {
    this.saved.update((all) => all.map((item) => (item.id === id ? { ...item, ...part } : item)));
  }
}
