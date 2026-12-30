// Compiled, never run: every control has to fit the three kinds of Angular forms.
import { JsyButton } from "@24vlh/jsy-angular";
import {
  JsyDateField,
  type JsyPeriod,
  type JsyPeriodError,
  JsyPeriodField,
  type JsyReadyPeriod,
  moveDay,
} from "@24vlh/jsy-angular/calendar";
import {
  JsyEditor,
  JsyEditorPreview,
  type JsyEditorTarget,
  type JsyEditorTool,
} from "@24vlh/jsy-angular/editor";
import {
  formSession,
  JsyDateTime,
  type JsyDateTimeError,
  JsyField,
  JsyFieldControl,
  JsyFieldGroup,
  JsyFileChooser,
  JsyFormProblems,
  JsyMultiSelect,
  JsyQuantity,
  JsySaveStatus,
  JsySearchSelect,
  type JsyStoredFile,
  type JsyTagCheck,
  JsyTagField,
  type JsyTagSource,
} from "@24vlh/jsy-angular/forms";
import { JsyNewPassword, JsyOneTimeCode, JsyPassword } from "@24vlh/jsy-angular/sign-in";
import { Component, signal } from "@angular/core";
import { FormControl, FormsModule, ReactiveFormsModule } from "@angular/forms";
import { FormField, form, max, maxLength, min, required } from "@angular/forms/signals";

interface Visit {
  readonly name: string;
  readonly seats: number | null;
  readonly language: string | null;
  readonly days: readonly string[];
  readonly tags: readonly string[];
  readonly notes: string;
  readonly day: string | null;
  readonly period: JsyPeriod | null;
  readonly start: string | null;
  readonly papers: readonly File[];
  readonly password: string;
  readonly code: string;
  readonly kind: string;
}

@Component({
  selector: "test-signal-forms",
  imports: [
    FormField,
    JsyButton,
    JsyDateField,
    JsyDateTime,
    JsyEditor,
    JsyEditorPreview,
    JsyField,
    JsyFieldControl,
    JsyFieldGroup,
    JsyFileChooser,
    JsyFormProblems,
    JsyMultiSelect,
    JsyNewPassword,
    JsyPassword,
    JsyPeriodField,
    JsyOneTimeCode,
    JsyQuantity,
    JsySaveStatus,
    JsySearchSelect,
    JsyTagField,
  ],
  template: `
    <jsy-form-problems [problems]="visit().errorSummary()"/>
    <jsy-field label="Name" [limit]="80">
      <input class="jsy-text-input" jsyFieldControl [formField]="visit.name">
    </jsy-field>
    <jsy-quantity label="Seats" [formField]="visit.seats"/>
    <jsy-search-select label="Language" [options]="languages" [formField]="visit.language"/>
    <jsy-multi-select label="Days" [options]="days" [formField]="visit.days"/>
    <jsy-tag-field label="Tags" [source]="find" [check]="check" [formField]="visit.tags"/>
    <jsy-editor label="Notes" [session]="session" [tools]="tools" [choosePicture]="picture" [formField]="visit.notes">
      <ng-template jsyEditorPreview let-text>{{ text.length }}</ng-template>
    </jsy-editor>
    <jsy-date-field label="Day" earliest="2027-03-01" [closed]="closed" [formField]="visit.day"/>
    <jsy-period-field label="Report" latest="2027-04-30" [ready]="ready" [formField]="visit.period"/>
    <jsy-period-field label="Report" [errors]="[long]" touched/>
    <jsy-date-time label="Start" timeZone="Europe/Helsinki" earliest="2027-03-01" latest="2027-05-31" [formField]="visit.start"/>
    <jsy-date-time label="End" timeOptional earliest="2027-03-01" minTime="09:00" maxTime="17:00" [errors]="[late]"
      [timeError]="null"/>
    <jsy-file-chooser label="Papers" multiple [formField]="visit.papers" [stored]="stored"
      (removeRequested)="gone = $event"/>
    <jsy-new-password label="New password" [formField]="visit.password"/>
    <jsy-password label="Password" [formField]="visit.password"/>
    <jsy-one-time-code label="Code" [formField]="visit.code"/>
    <fieldset jsyFieldGroup label="Kind" [field]="visit.kind">
      <label class="jsy-choice"><input type="radio" value="tour" [formField]="visit.kind"> Tour</label>
    </fieldset>
    <jsy-save-status [session]="session"/>
    <button jsyButton type="button" (click)="session.save()">Save</button>
  `,
})
export class SignalForms {
  readonly closed = (day: string) => (day.endsWith("-01") ? "Closed." : null);
  readonly ready: readonly JsyReadyPeriod[] = [
    { name: "Two weeks", period: (to) => ({ from: moveDay(to, { days: -13 }), to }) },
  ];
  readonly long: JsyPeriodError = { kind: "long", part: "last", message: "Too long." };
  readonly late: JsyDateTimeError = { kind: "late", part: "time", message: "Too late." };
  readonly languages = [{ id: "fi", label: "Finnish" }];
  readonly days = [{ id: "mo", label: "Monday", group: "Week" }];
  readonly find: JsyTagSource = async (query, signal) => (signal.aborted ? [] : [query]);
  readonly check: JsyTagCheck = (tag) => (tag.length > 40 ? "Too long." : null);
  readonly stored: readonly JsyStoredFile[] = [{ id: "a", name: "Plan.pdf" }];
  gone?: JsyStoredFile;
  readonly draft = signal<Visit>({
    name: "",
    seats: 2,
    language: null,
    days: [],
    tags: [],
    notes: "",
    day: null,
    period: null,
    start: null,
    papers: [],
    password: "",
    code: "",
    kind: "tour",
  });
  readonly visit = form(this.draft, (path) => {
    required(path.name);
    maxLength(path.name, 80);
    min(path.seats, 1);
    max(path.seats, 8);
    maxLength(path.days, 3);
    maxLength(path.tags, 5);
    maxLength(path.notes, 5000);
    required(path.start);
    required(path.day);
    required(path.period);
    required(path.password);
  });
  readonly session = formSession({ draft: this.draft, save: async () => {} });
  readonly tools: readonly JsyEditorTool[] = ["bold", "link", "picture"];
  readonly picture = async (): Promise<JsyEditorTarget> => ({
    address: "/pier.jpg",
    words: "A pier",
  });
}

@Component({
  selector: "test-other-forms",
  imports: [
    FormsModule,
    JsyFileChooser,
    JsyMultiSelect,
    JsyQuantity,
    JsySearchSelect,
    JsyTagField,
    ReactiveFormsModule,
  ],
  template: `
    <jsy-quantity label="Copies" [formControl]="copies"/>
    <jsy-quantity label="Copies" name="copies" [(ngModel)]="plain"/>
    <jsy-quantity label="Copies" min="1" [(value)]="amount"/>
    <jsy-search-select label="Language" disabled [options]="[]" [(value)]="language"/>
    <jsy-multi-select label="Days" maxLength="3" [options]="[]" [formControl]="days"/>
    <jsy-tag-field label="Days" maxLength="3" [options]="['Monday']" [formControl]="days"/>
    <jsy-file-chooser label="Papers" multiple maxFiles="2" maxSize="1000" [(value)]="papers"/>
  `,
})
export class OtherForms {
  readonly copies = new FormControl<number | null>(1);
  plain: number | null = 1;
  readonly amount = signal<number | null>(1);
  readonly language = signal<string | null>(null);
  readonly days = new FormControl<readonly string[]>([], { nonNullable: true });
  readonly papers = signal<readonly File[]>([]);
}
