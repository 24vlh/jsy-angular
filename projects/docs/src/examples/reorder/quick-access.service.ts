import type { JsyOrderProposal } from "@24vlh/jsy-angular/operations";
import { Injectable, signal } from "@angular/core";
import { accept, initialOrder, refresh } from "./tools";

@Injectable()
export class QuickAccessService {
  private readonly current = signal(initialOrder());
  readonly order = this.current.asReadonly();

  save(proposal: JsyOrderProposal) {
    const next = accept(this.order(), proposal);
    if (!next) return false;
    this.current.set(next);
    return true;
  }

  refresh() {
    this.current.update(refresh);
  }
}
