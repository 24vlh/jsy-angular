import {
  afterRenderEffect,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  isDevMode,
  numberAttribute,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import { uniqueId } from "../ids";
import { injectLabels, type JsyConsentLabels } from "../labels";
import { JsyConsent } from "./consent";

/**
 * The question at the lower edge of the window. Put it last on the page. Everything else stays
 * usable, both answers weigh the same and nothing is chosen beforehand.
 */
@Component({
  selector: "section[jsyConsentNotice]",
  imports: [JsyButton],
  host: {
    class: "jsy-consent jsy-motion",
    "[hidden]": "!consent.asking()",
    "[attr.aria-labelledby]": "id",
    "(keydown.escape)": "leave($event)",
  },
  template: `
    <form class="jsy-consent__layout" (submit)="save($event)">
      <div class="jsy-consent__text">
        <h2 #title class="jsy-consent__title" tabindex="-1" [id]="id" [attr.aria-level]="headingLevel()">{{ words().title }}</h2>
        <p>{{ words().message }}</p>
        <ng-content/>
      </div>
      <div class="jsy-consent__answers">
        <button jsyButton type="button" (click)="consent.refuseAll()">{{ words().refuse }}</button>
        <button jsyButton type="button" (click)="consent.allowAll()">{{ words().accept }}</button>
      </div>
      <details #choices class="jsy-disclosure jsy-consent__choices">
        <summary>{{ words().choose }}</summary>
        <div class="jsy-disclosure__body">
          <fieldset class="jsy-consent__purposes" [attr.aria-label]="words().purposes">
            <label class="jsy-switch jsy-consent__purpose">
              <input type="checkbox" role="switch" checked disabled>
              <span><strong>{{ words().needed }}</strong><small>{{ words().neededDetail }}</small></span>
            </label>
            @for (purpose of consent.purposes(); track purpose.id) {
              <label class="jsy-switch jsy-consent__purpose">
                <input type="checkbox" role="switch" name="purpose" [value]="purpose.id">
                <span><strong>{{ purpose.label }}</strong>@if (purpose.detail; as detail) {<small>{{ detail }}</small>}</span>
              </label>
            }
          </fieldset>
          <div class="jsy-cluster">
            <button jsyButton type="submit">{{ words().save }}</button>
            <button jsyButton type="button" variant="quiet" [hidden]="!closable()" (click)="consent.close()">{{ words().keep }}</button>
          </div>
        </div>
      </details>
    </form>
  `,
})
export class JsyConsentNotice {
  readonly headingLevel = input(2, { transform: numberAttribute });
  readonly labels = input<Partial<JsyConsentLabels>>({});

  protected readonly consent = inject(JsyConsent);
  protected readonly id = uniqueId("consent");
  protected readonly words = injectLabels(
    "consent",
    {
      title: "May we use more than this site needs?",
      message: "Everything here works the same if you refuse.",
      refuse: "Refuse all",
      accept: "Accept all",
      choose: "Choose for each purpose",
      purposes: "Purposes",
      needed: "Needed",
      neededDetail: "Keeps the site working and remembers this answer. Always on.",
      save: "Save my choice",
      keep: "Leave it as it is",
    },
    this.labels,
  );
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly title = viewChild.required<ElementRef<HTMLElement>>("title");
  private readonly choices = viewChild.required<ElementRef<HTMLDetailsElement>>("choices");
  /** After the first answer the question can close without a new one. */
  protected readonly closable = computed(() => this.consent.changing() && this.consent.settled());

  constructor() {
    // The switches show the answer that counts, whenever the question appears or the answer changes.
    afterRenderEffect(() => {
      const allowed = this.consent.answer()?.allowed ?? [];
      this.consent.asking();
      this.consent.purposes();
      for (const field of this.fields()) field.checked = allowed.includes(field.value);
    });
    afterRenderEffect(() => {
      if (this.consent.changing()) {
        this.choices().nativeElement.open = true;
        this.title().nativeElement.focus({ preventScroll: true });
      } else if (!this.consent.asking()) this.giveBack();
    });
  }

  protected save(event: Event) {
    event.preventDefault();
    this.consent.choose(
      this.fields()
        .filter((field) => field.checked)
        .map((field) => field.value),
    );
  }

  protected leave(event: Event) {
    if (!this.closable()) return;
    event.preventDefault();
    this.consent.close();
  }

  private fields() {
    return Array.from(this.host.querySelectorAll<HTMLInputElement>('[name="purpose"]'));
  }

  // The hidden section still holds the focus at this moment. Whoever is elsewhere keeps their place.
  private giveBack() {
    if (!this.host.contains(this.host.ownerDocument.activeElement)) return;
    const target = this.consent.returnTarget();
    target?.focus({ preventScroll: true });
    if (!target && isDevMode())
      console.warn("Add a button with jsyConsentOpen, so that people can change their answer.");
  }
}
