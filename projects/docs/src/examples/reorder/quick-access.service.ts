import { Injectable, signal } from "@angular/core";
import { accept, tools } from "./tools";

@Injectable()
export class QuickAccessService {
  private readonly current = signal<readonly string[]>(tools.map((tool) => tool.id));
  readonly order = this.current.asReadonly();

  save(order: readonly string[]) {
    const accepted = accept(this.current(), order);
    if (accepted) this.current.set(accepted);
    return !!accepted;
  }

  /** Stands in for a change that arrives while someone arranges the tools. */
  refresh() {
    this.current.update((order) =>
      order.includes("files")
        ? order.filter((id) => id !== "files")
        : [...order.slice(0, -1), "files", "start"],
    );
  }
}
