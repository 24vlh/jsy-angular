import { JsyButton } from "@24vlh/jsy-angular";
import {
  type JsyOrderProposal,
  type JsyOrderSnapshot,
  JsyReorder,
  type JsyReorderLabels,
} from "@24vlh/jsy-angular/operations";
import { Component, signal } from "@angular/core";
import { accept, initialOrder, labels, refresh, tool } from "./tools.js";

@Component({
  selector: "quick-access",
  imports: [JsyButton, JsyReorder],
  templateUrl: "./angular.html",
})
export class QuickAccess {
  readonly tool = tool;
  readonly labels: JsyReorderLabels = labels;
  readonly order = signal<JsyOrderSnapshot>(initialOrder());
  readonly mode = signal<"view" | "arrange">("view");
  readonly handles = signal(true);
  readonly message = signal("");

  arrange() {
    this.message.set("");
    this.mode.set("arrange");
  }

  cancel() {
    this.message.set("Draft discarded. The saved order is unchanged.");
    this.mode.set("view");
  }

  save(proposal: JsyOrderProposal) {
    const next = accept(this.order(), proposal);
    if (!next) {
      this.message.set("The tools changed. Review the current list and try again.");
      return;
    }
    this.order.set(next);
    this.message.set("Order saved for this page.");
    this.mode.set("view");
  }

  refresh() {
    const next = refresh(this.order());
    this.order.set(next);
    this.message.set(
      next.orderedIds.includes("files")
        ? "Files restored. Draft reset."
        : "Files removed. Draft reset.",
    );
  }
}
