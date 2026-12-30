import { Component, input } from "@angular/core";
import { injectLabels, type JsyBreadcrumbsLabels } from "../labels";
import { injectLinkFollower } from "../links";

/** A page above this one. */
export interface JsyStepUp {
  readonly href: string;
  readonly label: string;
}

/** Where a page belongs, from the top down to it. With little room only the nearest step shows. */
@Component({
  selector: "nav[jsyBreadcrumbs]",
  host: { class: "jsy-breadcrumbs", "[attr.aria-label]": "words().name" },
  template: `
    <ol>
      @for (step of steps(); track step.href) {
        <li><a class="jsy-link jsy-link--action" [href]="step.href" (click)="follow($event)">{{ step.label }}</a></li>
      }
      <li><span aria-current="page">{{ here() }}</span></li>
    </ol>
  `,
})
export class JsyBreadcrumbs {
  /** The pages above, the highest first. */
  readonly steps = input.required<readonly JsyStepUp[]>();
  /** The name of this page. */
  readonly here = input.required<string>();
  readonly labels = input<Partial<JsyBreadcrumbsLabels>>({});

  protected readonly words = injectLabels("breadcrumbs", { name: "Where you are" }, this.labels);
  protected readonly follow = injectLinkFollower();
}
