import { DestroyRef, Injectable, inject } from "@angular/core";

@Injectable()
export class ReportFieldsService {
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      for (const timer of this.timers) clearTimeout(timer);
    });
  }

  check(value: string, reply: (taken: boolean) => void) {
    const taken = value === "BAY-01";
    const timer = setTimeout(
      () => {
        this.timers.delete(timer);
        reply(taken);
      },
      taken ? 1800 : 400,
    );
    this.timers.add(timer);
  }
}
