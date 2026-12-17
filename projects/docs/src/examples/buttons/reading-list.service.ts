import { DestroyRef, Injectable, inject, signal } from "@angular/core";

@Injectable()
export class ReadingListService {
  private readonly articles = signal<ReadonlySet<string>>(new Set());
  private readonly pending = signal(false);
  readonly busy = this.pending.asReadonly();
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  contains(id: string) {
    return this.articles().has(id);
  }

  toggle(id: string) {
    if (this.busy()) return;
    this.pending.set(true);
    // Stand in for a save request. Only commit the result after it completes.
    this.timer = setTimeout(() => {
      const next = new Set(this.articles());
      if (next.has(id)) next.delete(id);
      else next.add(id);
      this.articles.set(next);
      this.pending.set(false);
    }, 850);
  }
}
