import {
  JsyButton,
  type JsyDataState,
  JsyState,
  type JsyStateMessage,
  resourceState,
} from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { Component, computed, inject, resource, signal } from "@angular/core";
import { type Answer, ReportService } from "./report-search.service";

@Component({
  selector: "report-search",
  imports: [JsyButton, JsyField, JsyFieldControl, JsyState],
  templateUrl: "./report-search.component.html",
  providers: [ReportService],
})
export class ReportSearch {
  private readonly reports = inject(ReportService);
  readonly server = this.reports.server;
  readonly query = signal("");

  /** A new query stops the request before it. */
  readonly request = resource({
    params: () => this.query().trim(),
    loader: ({ params, abortSignal }) => this.reports.find(params, abortSignal),
  });
  readonly found = resourceState(this.request, {
    empty: (answer) => !answer.reports.length,
    filtered: () => !!this.query().trim(),
  });

  readonly messages = computed<Partial<Record<JsyDataState, JsyStateMessage>>>(() => ({
    "no-match": {
      title: `No report about “${this.query().trim()}”`,
      message: "Look for a station or a month.",
    },
    "no-access": {
      title: "Only the harbour team reads these reports",
      message: "The harbour office can give you access.",
    },
  }));

  heading({ query, reports }: Answer) {
    const count = reports.length === 1 ? "1 report" : `${reports.length} reports`;
    return query ? `${count} about “${query}”` : count;
  }
}
