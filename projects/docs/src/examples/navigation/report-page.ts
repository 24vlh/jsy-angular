import { JsyState, resourceState } from "@24vlh/jsy-angular";
import { pageHead } from "@24vlh/jsy-angular/site";
import { httpResource } from "@angular/common/http";
import { Component, computed, inject } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute } from "@angular/router";

interface Report {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly text: string;
}

@Component({
  selector: "app-report-page",
  imports: [JsyState],
  template: `
    <h1>{{ report.value()?.title ?? "Report" }}</h1>
    <jsy-state skeleton="article" [state]="report.state()" (actionRequested)="request.reload()">
      <ng-template><p>{{ report.value()?.text }}</p></ng-template>
    </jsy-state>
  `,
})
export class ReportPage {
  private readonly route = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  private readonly id = computed(() => this.route().get("id"));
  readonly request = httpResource<Report>(() => `/api/reports/${this.id()}`);
  readonly report = resourceState(this.request, { subject: this.id });

  constructor() {
    pageHead(() => {
      const report = this.report.value();
      if (!report) return null;
      return {
        title: report.title,
        description: report.summary,
        address: `/reports/${report.id}`,
        type: "article",
        data: { "@context": "https://schema.org", "@type": "Report", name: report.title },
      };
    });
  }
}
