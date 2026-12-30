import { DOCUMENT } from "@angular/common";
import { afterEveryRender, Injectable, Injector, inject } from "@angular/core";
import { followBars } from "./position";

/** Measures the bars at the lower edge while a message floats above them, and at no other time. */
@Injectable({ providedIn: "root" })
export class Bars {
  private readonly page = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly users = new Set<symbol>();
  private end = () => {};

  /** Returns a function that ends it. Two places for messages share one measurement. */
  follow() {
    const user = Symbol("messages");
    if (!this.users.size) this.begin();
    this.users.add(user);
    return () => {
      if (this.users.delete(user) && !this.users.size) this.end();
    };
  }

  private begin() {
    const bars = followBars(this.page);
    // A bar that appears, leaves or gets another button is drawn by Angular.
    const drawn = afterEveryRender({ read: () => bars.look() }, { injector: this.injector });
    this.end = () => {
      drawn.destroy();
      bars.stop();
    };
  }
}
