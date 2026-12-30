import { NgTemplateOutlet } from "@angular/common";
import {
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  ElementRef,
  effect,
  inject,
  input,
  linkedSignal,
  model,
  numberAttribute,
  output,
  signal,
  untracked,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyCopy } from "../copy";
import { uniqueId } from "../ids";
import { injectLabels, type JsyCodeAppLabels } from "../labels";
import { tellDeveloper } from "../problem";
import { appLink, keyGroups } from "./code-app-state";
import { JsyOneTimeCode } from "./one-time-code";

/** "expired" means that the server no longer waits for this key. */
export type JsyCodeAppProblem = "wrong" | "expired";

/**
 * Connects an app for codes with an account: scan the picture, or open the app on this device, then
 * type its first code. The way that suits the device comes first and the other one stays at hand.
 * Your server makes the key and checks the code. The key is kept nowhere here.
 */
@Component({
  selector: "jsy-code-app",
  imports: [JsyButton, JsyCopy, JsyOneTimeCode, NgTemplateOutlet],
  host: { class: "jsy-stack" },
  template: `
    @if (problem() === "expired") {
      <div class="jsy-notice jsy-notice--warning" role="group" tabindex="-1" data-jsy-for="expired"
        [attr.aria-labelledby]="id + '-title'" [attr.aria-describedby]="id + '-detail'">
        <div class="jsy-notice__content">
          <strong class="jsy-notice__title" [id]="id + '-title'">{{ words().expired }}</strong>
          <p class="jsy-notice__message" [id]="id + '-detail'">{{ words().expiredDetail }}</p>
          <div class="jsy-notice__actions">
            <button jsyButton type="button" [busy]="busy()" (click)="newKeyRequested.emit()">{{ words().renew }}</button>
          </div>
        </div>
      </div>
    } @else {
      <ng-content><p>{{ words().explain }}</p></ng-content>
      @if (here() || !picture()) {
        <ng-container [ngTemplateOutlet]="direct"/>
        @if (picture()) {
          <details class="jsy-disclosure">
            <summary>{{ words().elsewhere }}</summary>
            <div class="jsy-disclosure__body"><ng-container [ngTemplateOutlet]="scan"/></div>
          </details>
        }
      } @else {
        <ng-container [ngTemplateOutlet]="scan"/>
        <details class="jsy-disclosure" [open]="lost()">
          <summary>{{ words().noCamera }}</summary>
          <div class="jsy-disclosure__body"><ng-container [ngTemplateOutlet]="direct"/></div>
        </details>
      }
      <jsy-one-time-code data-jsy-for="code" [label]="words().code" [length]="length()" [readonly]="busy()"
        [error]="problem() === 'wrong' ? words().wrong : null" [(value)]="code" (completed)="completed.emit($event)"/>
    }
    <ng-template #scan>
      @if (lost()) {
        <p role="status">{{ words().lost }}</p>
      } @else {
        <figure class="jsy-qr">
          <div class="jsy-qr__code jsy-qr__code--edged"><img [src]="picture()" [alt]="words().picture" (error)="lost.set(true)"></div>
          <figcaption class="jsy-qr__text">{{ words().scan }}</figcaption>
        </figure>
      }
    </ng-template>
    <ng-template #direct>
      <div class="jsy-stack jsy-stack--tight">
        @if (here() && address(); as link) {
          <div><a class="jsy-button" [href]="link">{{ words().open }}</a></div>
        }
        <span>{{ words().useKey }}</span>
        <jsy-copy [value]="groups().join('')" [shown]="groups().join(' ')" [label]="words().copyKey"/>
      </div>
    </ng-template>
  `,
})
export class JsyCodeApp {
  /** The key for typing. Spaces in it do not matter. */
  readonly key = input.required<string>();
  /** The address of the picture that the app scans, with its white edge. */
  readonly picture = input<string | null>(null);
  /** The same key as an otpauth: link, which opens the app on this device. */
  readonly link = input<string | null>(null);
  readonly length = input(6, { transform: numberAttribute });
  readonly code = model("");
  readonly problem = input<JsyCodeAppProblem | null>(null);
  /** The server checks the code or makes a new key. */
  readonly busy = input(false, { transform: booleanAttribute });
  readonly labels = input<Partial<JsyCodeAppLabels>>({});
  /** Every digit is there. A form around the control is sent as well. */
  readonly completed = output<string>();
  /** The key has expired and the person wants another one. */
  readonly newKeyRequested = output<void>();

  protected readonly id = uniqueId("code-app");
  protected readonly words = injectLabels(
    "codeApp",
    {
      explain:
        "An app for codes shows a new code every few moments. Connect it once, and signing in asks for that code too.",
      scan: "Add an entry in the app and scan this picture.",
      picture: "Picture for the camera of the app",
      lost: "The picture did not load. Use the key.",
      noCamera: "Without a camera",
      elsewhere: "The app is on another device",
      open: "Open the app for codes",
      useKey: "Type or paste this key into the app.",
      copyKey: "Copy the key",
      code: "The code that the app shows now",
      wrong:
        "This code does not fit. Take the one that the app shows now. If that one fails too, let its device set the clock by itself.",
      expired: "This key no longer works",
      expiredDetail: "Remove its entry from the app and get a new key.",
      renew: "Get a new key",
    },
    this.labels,
  );
  /** The app is most likely on the device that shows this page. */
  protected readonly here = signal(false);
  protected readonly lost = linkedSignal({ source: this.picture, computation: () => false });
  protected readonly groups = computed(() => keyGroups(this.key()));
  protected readonly address = computed(() => appLink(this.link()));

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterNextRender(() => {
      this.here.set(!!host.ownerDocument.defaultView?.matchMedia("(pointer: coarse)").matches);
    });
    let last: string | null = null;
    effect(() => {
      const key = this.groups().join("");
      // A code belongs to its key and goes with it, also when the server gives out the same one again.
      if (this.problem() === "expired" || (last !== null && last !== key))
        untracked(() => this.code.set(""));
      last = key;
    });
    effect(() => {
      if (this.link() && !this.address())
        tellDeveloper(
          "jsy-code-app takes a link that begins with otpauth: and leaves this one out.",
        );
    });

    // The place of the focus goes away with the key, so somebody inside is led to the next step.
    let expired: boolean | null = null;
    let inside = false;
    effect(() => {
      this.problem();
      inside = expired !== null && host.contains(host.ownerDocument.activeElement);
    });
    afterRenderEffect(() => {
      const now = this.problem() === "expired";
      const changed = expired !== null && expired !== now;
      expired = now;
      if (!changed || !inside) return;
      host
        .querySelector<HTMLElement>(now ? "[data-jsy-for=expired]" : "a[href],summary,button")
        ?.focus();
    });
  }
}
