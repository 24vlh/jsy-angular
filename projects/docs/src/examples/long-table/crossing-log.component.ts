import { JsyButton, JsyNotify, JsySelection } from "@24vlh/jsy-angular";
import {
  JsyLongTable,
  JsyRows,
  JsySelectionBar,
  JsySelectionTable,
  JsySelectRow,
  JsySelectShown,
  JsySort,
} from "@24vlh/jsy-angular/data";
import { JsyMarked } from "@24vlh/jsy-angular/find";
import { Component, inject, signal } from "@angular/core";
import { type Crossing, Crossings } from "./crossing-log.service";

@Component({
  selector: "crossing-log",
  imports: [
    JsyButton,
    JsyLongTable,
    JsyMarked,
    JsyRows,
    JsySelectionBar,
    JsySelectionTable,
    JsySelectRow,
    JsySelectShown,
    JsySort,
  ],
  providers: [Crossings],
  templateUrl: "./crossing-log.component.html",
})
export class CrossingLog {
  readonly crossings = inject(Crossings);
  private readonly notify = inject(JsyNotify);
  readonly query = signal("");
  readonly chosen = signal(JsySelection.none);
  readonly idOf = ({ id }: Crossing) => id;
  readonly textOf = ({ number, boat, route, note }: Crossing) =>
    `${number} ${boat} ${route} ${note}`;

  print() {
    window.print();
  }

  remove() {
    const { count, undo } = this.crossings.remove(this.chosen());
    this.chosen.set(JsySelection.none);
    this.notify.show({
      title: count === 1 ? "1 crossing deleted" : `${count} crossings deleted`,
      action: { label: "Undo", run: undo },
    });
  }
}
