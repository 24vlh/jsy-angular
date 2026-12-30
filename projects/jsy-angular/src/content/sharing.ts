import { copyIcon, shareIcon } from "@24vlh/jsy-css/icons/core.js";
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  linkedSignal,
  model,
  output,
  signal,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyField, JsyFieldControl } from "../forms/field";
import { JsyIcon, type JsyIconData } from "../icon";
import { uniqueId } from "../ids";
import { keepFocus } from "../keep-focus";
import { injectLabels, type JsySharingLabels } from "../labels";
import {
  type JsyShareDestination,
  type JsyShared,
  sameShared,
  shareable,
  shareDestinations,
} from "./share-state";

type Outcome = "copying" | "sharing" | "copied" | "manual" | "handedOff" | "failed";

/** Shows a link, copies it and passes it to the other applications of the device. */
@Component({
  selector: "jsy-sharing",
  imports: [JsyIcon, JsyButton, JsyField, JsyFieldControl],
  host: { class: "jsy-stack" },
  template: `
    @if (choices().length > 1) {
      <fieldset class="jsy-segmented" [attr.aria-label]="words().scope">
        @for (item of choices(); track item.id) {
          <label>
            <input type="radio" [name]="controlId() + '-scope'" [value]="item.id"
              [checked]="item.id === destination()?.id" (change)="scope.set(item.id)">
            {{ item.label }}
          </label>
        }
      </fieldset>
    }
    @if (link(); as link) {
      @if (link.title) { <strong>{{link.title}}</strong> }
      <jsy-field [label]="words().address" [controlId]="controlId()">
        <input #address jsyFieldControl class="jsy-text-input" type="text" dir="ltr"
          readonly [value]="link.address">
      </jsy-field>
      <div class="jsy-actions">
        @if (canShare()) {
          <button type="button" jsyButton variant="primary" [softDisabled]="pending()"
            (click)="share(link)">
            <svg [jsyIcon]="shareIcon"></svg>
            {{words().share}}
          </button>
        }
        @if (destination()?.canCopy !== false) {
          <button type="button" jsyButton [variant]="canShare() ? 'default' : 'primary'"
            [softDisabled]="pending()" (click)="copy(link, address)">
            <svg [jsyIcon]="copyIcon"></svg>
            {{words().copy}}
          </button>
        }
        <output>{{message()}}</output>
      </div>
    } @else {
      <p role="status" tabindex="-1">{{words().unavailable}}</p>
    }
  `,
})
export class JsySharing {
  protected readonly copyIcon: JsyIconData = copyIcon;
  protected readonly shareIcon: JsyIconData = shareIcon;
  /** The address to share. Use "destinations" when there is more than one. */
  readonly address = input("");
  /** What the address leads to, such as the title of the page. */
  readonly heading = input("");
  readonly destinations = input<readonly JsyShareDestination[]>([]);
  /** The ID of the chosen destination. By default the first one. */
  readonly scope = model<string | null>(null);
  readonly controlId = input(uniqueId("sharing"));
  readonly labels = input<Partial<JsySharingLabels>>({});
  protected readonly words = injectLabels(
    "sharing",
    {
      scope: "What to share",
      address: "Link",
      unavailable: "This cannot be shared.",
      copy: "Copy link",
      copying: "Copying",
      copied: "Link copied",
      manual: "Selected. Press Ctrl+C to copy.",
      share: "Share",
      sharing: "Opening",
      handedOff: "Passed on",
      failed: "That did not work. Copy the link instead.",
    },
    this.labels,
  );
  readonly copied = output<JsyShared>();
  readonly shared = output<JsyShared>();

  private readonly destroy = inject(DestroyRef);
  protected readonly choices = computed(() =>
    shareDestinations(this.destinations(), this.address(), this.heading()),
  );
  protected readonly destination = computed(() => {
    const choices = this.choices();
    return choices.find((item) => item.id === this.scope()) ?? choices[0];
  });
  protected readonly link = computed(() => shareable(this.destination()), { equal: sameShared });
  /** Known in the browser only. */
  private readonly system = signal(false);
  protected readonly canShare = computed(
    () => this.system() && this.destination()?.canShare !== false,
  );
  private readonly outcome = linkedSignal<Outcome | null>(() => {
    this.link();
    return null;
  });
  protected readonly pending = computed(
    () => this.outcome() === "copying" || this.outcome() === "sharing",
  );
  protected readonly message = computed(() => {
    const outcome = this.outcome();
    return outcome ? this.words()[outcome] : "";
  });

  constructor() {
    afterNextRender(() => this.system.set("share" in navigator));
    keepFocus(
      () => [this.choices(), this.link(), this.canShare()],
      (host) => host.querySelector('input[readonly], input[type="radio"], p[role="status"]'),
    );
  }

  protected async copy(link: JsyShared, field: HTMLInputElement) {
    this.outcome.set("copying");
    let copied = true;
    try {
      await navigator.clipboard.writeText(link.address);
    } catch {
      if (this.changed(link)) return;
      // The clipboard needs HTTPS. A device on the local network often has none.
      const button = field.ownerDocument.activeElement as HTMLElement | null;
      field.focus();
      field.select();
      copied = field.ownerDocument.execCommand("copy");
      if (copied) button?.focus();
    }
    if (copied) this.copied.emit(link);
    if (!this.changed(link)) this.outcome.set(copied ? "copied" : "manual");
  }

  protected async share(link: JsyShared) {
    this.outcome.set("sharing");
    let outcome: Outcome | null = "handedOff";
    try {
      await navigator.share({ title: link.title || undefined, url: link.address });
      this.shared.emit(link);
    } catch (error) {
      // Closing the list of applications is not a failure.
      const closed = error instanceof DOMException && error.name === "AbortError";
      outcome = closed ? null : "failed";
    }
    if (!this.changed(link)) this.outcome.set(outcome);
  }

  private changed(link: JsyShared) {
    return this.destroy.destroyed || this.link() !== link;
  }

  // Removing the last alternative can also remove the focused choice or action.
}
