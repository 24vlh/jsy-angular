import { Injectable, signal } from "@angular/core";

@Injectable()
export class DepthEditorService {
  readonly saved = signal(1.25);
  readonly limit = signal(2);
  readonly waiting = signal(false);
  private timer?: ReturnType<typeof setTimeout>;

  changeLimit() {
    if (this.limit() === 1) return this.limit.set(2);
    this.waiting.set(true);
    this.timer = setTimeout(() => {
      this.waiting.set(false);
      this.limit.set(1);
    }, 1200);
  }

  ngOnDestroy() {
    clearTimeout(this.timer);
  }
}
