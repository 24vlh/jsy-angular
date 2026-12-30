import { JsyButton, JsyDialog, JsyDialogTitle } from "@24vlh/jsy-angular";
import { JsyCodeBlock } from "@24vlh/jsy-angular/developer";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { JsyLiveLog, type JsyLogLine, type JsyLogReview } from "@24vlh/jsy-angular/operations";
import { Component, computed, inject, signal } from "@angular/core";
import { TransferFeed } from "./transfer-monitor.service";

@Component({
  selector: "transfer-monitor",
  imports: [
    JsyButton,
    JsyCodeBlock,
    JsyDialog,
    JsyDialogTitle,
    JsyField,
    JsyFieldControl,
    JsyLiveLog,
  ],
  providers: [TransferFeed],
  templateUrl: "./transfer-monitor.component.html",
})
export class TransferMonitor {
  readonly feed = inject(TransferFeed);
  readonly query = signal("");
  /** Without a filter the log has nothing to compare. */
  readonly matches = computed(() => {
    const words = this.query().trim().toLowerCase();
    return words ? ({ message }: JsyLogLine) => message.toLowerCase().includes(words) : null;
  });
  readonly review = signal<JsyLogReview | null>(null);
  readonly text = computed(
    () =>
      this.review()
        ?.entries.map((line) => `${line.sequence}  ${line.time}  ${line.source}  ${line.message}`)
        .join("\n") ?? "",
  );
}
