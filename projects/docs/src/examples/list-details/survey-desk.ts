import { JsyListDetails } from "@24vlh/jsy-angular/data";
import { Component, computed, signal } from "@angular/core";

@Component({
  selector: "survey-desk",
  imports: [JsyListDetails],
  template: `
    <jsy-list-details listLabel="Surveys" detailLabel="Chosen survey" [widths]="widths" keepAs="survey-desk-width"
      exact hideable [(listHidden)]="alone">
      <ul class="jsy-collection">
        @for (survey of surveys; track survey.id) {
          <li class="jsy-collection__row">
            <button type="button" class="jsy-collection__item" [attr.aria-current]="survey.id === chosen() || null"
              (click)="chosen.set(survey.id)">
              <span>{{ survey.title }}</span>
              <small>{{ survey.id }}</small>
            </button>
          </li>
        }
      </ul>
      <ng-container jsyDetail>
        <h3>{{ open().title }}</h3>
        <dl class="jsy-facts">
          <div><dt>Survey</dt><dd>{{ open().id }}</dd></div>
          <div><dt>Diver</dt><dd>{{ open().diver }}</dd></div>
          <div><dt>Found</dt><dd>{{ open().found }}</dd></div>
        </dl>
      </ng-container>
    </jsy-list-details>
  `,
})
export class SurveyDesk {
  readonly widths = { min: 25, max: 70, usual: 40 };
  readonly surveys = [
    { id: "P08", title: "Pier 8, north side", diver: "Ines Falk", found: "Two loose bolts" },
    { id: "P09", title: "Pier 9, below the crane", diver: "Tomas Reed", found: "Nothing" },
    { id: "B02", title: "Breakwater, second section", diver: "Ines Falk", found: "One new crack" },
  ];
  readonly chosen = signal("P08");
  readonly alone = signal(false);
  readonly open = computed(
    () => this.surveys.find(({ id }) => id === this.chosen()) ?? this.surveys[0],
  );
}
