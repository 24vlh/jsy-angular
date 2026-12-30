import { shieldIcon } from "@24vlh/jsy-css/icons/core.js";
import { NgTemplateOutlet } from "@angular/common";
import {
  Component,
  computed,
  contentChild,
  type ElementRef,
  inject,
  input,
  numberAttribute,
  TemplateRef,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyIcon, type JsyIconData } from "../icon";
import { injectLabels, type JsyConsentGateLabels } from "../labels";
import { JsyConsent } from "./consent";

/**
 * The place of something that waits for one purpose. Put the content into an ng-template.
 * It says why it waits and asks right there.
 */
@Component({
  selector: "jsy-consent-gate",
  imports: [JsyButton, JsyIcon, NgTemplateOutlet],
  template: `
    <div #area class="jsy-gate" role="group" tabindex="-1" [attr.aria-label]="heading() ?? words().title"
      [attr.data-jsy-state]="open() ? 'open' : 'waiting'" [style.--jsy-gate-height]="height()">
      @if (open()) {
        <ng-container [ngTemplateOutlet]="content()"/>
      } @else if (consent.known()) {
        <div class="jsy-state__message" data-jsy-for="waiting">
          <span class="jsy-state__sign"><svg [jsyIcon]="icon()"></svg></span>
          <h3 [attr.aria-level]="headingLevel()">{{ heading() ?? words().title }}</h3>
          @if (message() ?? purposeOf()?.detail; as detail) { <p>{{ detail }}</p> }
          <div class="jsy-state__actions">
            <button jsyButton type="button" (click)="allow()">{{ words().allow(purposeOf()?.label ?? purpose()) }}</button>
            <ng-content/>
          </div>
        </div>
      }
    </div>
  `,
})
export class JsyConsentGate {
  /** The ID of one purpose. */
  readonly purpose = input.required<string>();
  /** What is waiting, such as "This film waits for your permission". */
  readonly heading = input<string | null>(null);
  /** Who learns what when it loads. By default the words of the purpose. */
  readonly message = input<string | null>(null);
  readonly icon = input<JsyIconData>(shieldIcon);
  readonly headingLevel = input(3, { transform: numberAttribute });
  /** The height of the content, such as "20rem", so the page does not jump. */
  readonly height = input<string | null>(null);
  readonly labels = input<Partial<JsyConsentGateLabels>>({});

  protected readonly consent = inject(JsyConsent);
  protected readonly words = injectLabels(
    "consentGate",
    {
      title: "This waits for your permission",
      allow: (purpose) => `Allow: ${purpose}`,
    },
    this.labels,
  );
  protected readonly content = contentChild.required(TemplateRef);
  protected readonly open = computed(() => this.consent.allows(this.purpose()));
  protected readonly purposeOf = computed(() =>
    this.consent.purposes().find(({ id }) => id === this.purpose()),
  );
  private readonly area = viewChild.required<ElementRef<HTMLElement>>("area");

  protected allow() {
    // The pressed button is about to go. From here Tab leads into the content.
    this.area().nativeElement.focus({ preventScroll: true });
    this.consent.allow(this.purpose());
  }
}
