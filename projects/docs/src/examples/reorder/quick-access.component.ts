import { JsyButton, JsyIcon } from "@24vlh/jsy-angular";
import {
  type JsyOrderProposal,
  JsyReorder,
  type JsyReorderLabels,
} from "@24vlh/jsy-angular/operations";
import core from "@24vlh/jsy-css/icons/core.json";
import { Component, inject, signal } from "@angular/core";
import { QuickAccessService } from "./quick-access.service";
import { labels, tool } from "./tools";

@Component({
  selector: "quick-access",
  imports: [JsyIcon, JsyButton, JsyReorder],
  providers: [QuickAccessService],
  templateUrl: "./quick-access.component.html",
})
export class QuickAccess {
  readonly icons = core;
  readonly tool = tool;
  readonly labels: JsyReorderLabels = labels;
  private readonly access = inject(QuickAccessService);
  readonly order = this.access.order;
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
    if (!this.access.save(proposal)) {
      this.message.set("The tools changed. Review the current list and try again.");
      return;
    }
    this.message.set("Order saved for this page.");
    this.mode.set("view");
  }

  refresh() {
    this.access.refresh();
    this.message.set(
      this.order().orderedIds.includes("files")
        ? "Files restored. Draft reset."
        : "Files removed. Draft reset.",
    );
  }
}
