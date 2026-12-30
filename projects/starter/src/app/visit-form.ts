import { JsyButton, JsyConfirm, JsyNotify, JsyState, resourceState } from "@24vlh/jsy-angular";
import {
  formSession,
  JsyDateTime,
  JsyField,
  JsyFieldControl,
  JsyFormProblems,
  JsyQuantity,
  JsySaveStatus,
  JsySearchSelect,
} from "@24vlh/jsy-angular/forms";
import { pageHead } from "@24vlh/jsy-angular/site";
import { Component, effect, inject, input, resource, signal, viewChild } from "@angular/core";
import { FormField, form, max, maxLength, min, required, submit } from "@angular/forms/signals";
import { Router, RouterLink } from "@angular/router";
import { places, type VisitDraft, Visits } from "./visits";
import { words } from "./words";

const EMPTY: VisitDraft = { group: "", place: null, start: null, people: 2, note: "" };

/** A new visit, or an existing one when the address names it. */
@Component({
  selector: "app-visit-form",
  imports: [
    FormField,
    JsyButton,
    JsyDateTime,
    JsyField,
    JsyFieldControl,
    JsyFormProblems,
    JsyQuantity,
    JsySaveStatus,
    JsySearchSelect,
    JsyState,
    RouterLink,
  ],
  host: { class: "jsy-stack" },
  template: `
    <h1>{{ id() ? "Change the visit" : words.newVisit }}</h1>
    <jsy-state skeleton="card" [state]="id() ? visit.state() : 'ready'" (actionRequested)="record.reload()">
      <ng-template>
        <form class="jsy-stack jsy-measure" novalidate (submit)="send($event)">
          <jsy-form-problems [problems]="sent() ? fields().errorSummary() : []"/>
          <jsy-field [label]="words.group" [limit]="60">
            <input jsyFieldControl class="jsy-text-input" autocomplete="off" [formField]="fields.group">
          </jsy-field>
          <jsy-search-select [label]="words.place" [options]="places" [formField]="fields.place"/>
          <jsy-date-time [label]="words.start" [formField]="fields.start"/>
          <jsy-quantity [label]="words.people" [formField]="fields.people"/>
          <jsy-field [label]="words.note" optional hint="Everyone who can open the visit can read it">
            <textarea jsyFieldControl class="jsy-textarea" rows="3" [formField]="fields.note"></textarea>
          </jsy-field>
          <div class="jsy-cluster">
            <button jsyButton type="submit" variant="primary" [busy]="session.state() === 'saving'">Save</button>
            <a jsyButton routerLink="/visits">Back to the visits</a>
            @if (id()) {
              <button jsyButton type="button" variant="negative" (click)="remove()">Delete</button>
            }
            <jsy-save-status [session]="session"/>
          </div>
        </form>
      </ng-template>
    </jsy-state>
  `,
})
export class VisitForm {
  private readonly router = inject(Router);
  private readonly visits = inject(Visits);
  private readonly confirm = inject(JsyConfirm);
  private readonly notify = inject(JsyNotify);
  protected readonly words = words;
  protected readonly places = places.map((label) => ({ id: label, label }));

  /** From the address. */
  readonly id = input<string>();
  protected readonly record = resource({
    params: () => this.id(),
    loader: ({ params }) => this.visits.read(params),
  });
  protected readonly visit = resourceState(this.record);

  private readonly draft = signal(EMPTY);
  protected readonly fields = form(this.draft, (path) => {
    required(path.group);
    maxLength(path.group, 60);
    required(path.place);
    required(path.start);
    required(path.people);
    min(path.people, 1);
    max(path.people, 12);
  });
  readonly session = formSession<VisitDraft>({
    draft: this.draft,
    save: async (value) => {
      await this.visits.save(this.id(), value);
    },
  });
  protected readonly sent = signal(false);
  private readonly problems = viewChild(JsyFormProblems);

  constructor() {
    pageHead(() => ({ title: this.id() ? "Change the visit" : words.newVisit, hidden: true }));
    effect(() => {
      if (!this.record.hasValue()) return;
      const { id: _, ...draft } = this.record.value();
      this.session.load(draft);
    });
  }

  protected async send(event: Event) {
    event.preventDefault();
    this.sent.set(true);
    let saved = false;
    await submit(this.fields, {
      action: async () => {
        saved = await this.session.save();
        return undefined;
      },
      onInvalid: () => this.problems()?.focus(),
    });
    if (!saved) return;
    this.notify.show({ title: "Visit saved", message: this.draft().group, tone: "success" });
    await this.router.navigate(["/visits"]);
  }

  protected async remove() {
    const id = this.id();
    if (!id) return;
    const { group } = this.session.base();
    const removed = await this.confirm.ask({
      title: "Delete the visit?",
      message: `${group} loses its place at the harbour.`,
      tone: "negative",
      labels: { confirm: "Delete" },
      run: () => this.visits.remove(id),
    });
    if (!removed) return;
    this.session.discard();
    this.notify.show({ title: "Visit deleted", message: group });
    await this.router.navigate(["/visits"]);
  }
}
