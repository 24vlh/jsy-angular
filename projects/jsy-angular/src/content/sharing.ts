import core from "@24vlh/jsy-css/icons/core.json" with { type: "json" };
import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  linkedSignal,
  output,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyField, JsyFieldControl } from "../forms/field";
import { JsyIcon, type JsyIconData } from "../icon";
import {
  type JsyLinkCopyRequest,
  type JsyShareDestination,
  type JsyShareRequest,
  shareIndex,
  shareSnapshot,
} from "./share-state";

export interface JsySharingLabels {
  readonly scope: string;
  readonly address: string;
  readonly unavailable: string;
  readonly copy: string;
  readonly copying: string;
  readonly copied: string;
  readonly manual: string;
  readonly share: string;
  readonly sharing: string;
  readonly handedOff: string;
  readonly failed: string;
}

type Feedback = "idle" | "copied" | "manual" | "handedOff" | "failed";
type Pending = { readonly kind: "copying" | "sharing" };

@Component({
  selector: "jsy-sharing",
  imports: [JsyIcon, JsyButton, JsyField, JsyFieldControl],
  host: { class: "jsy-stack", "(focusout)": "restoreFocus($event)" },
  template: `
    @if (destinations().length > 1 || (destinations().length && !destination())) {
      <fieldset class="jsy-segmented" [attr.aria-label]="labels().scope">
        @for (item of destinations(); track item.id) {
          <label>
            <input type="radio" [name]="controlId() + '-scope'" [value]="item.id"
              [checked]="item.id === selected()" (change)="choose(item.id)">
            {{ item.label }}
          </label>
        }
      </fieldset>
    }
    @if (preview(); as link) {
      <strong>{{link.title}}</strong>
      <jsy-field [label]="labels().address" [controlId]="controlId()">
        <input #address jsyFieldControl class="jsy-text-input" type="text" dir="ltr"
          readonly [value]="link.address">
      </jsy-field>
      <div class="jsy-actions">
        @if (destination()?.canShare) {
          <button type="button" jsyButton variant="primary" [attr.aria-disabled]="busy() || null"
            (click)="share(address)">
            <svg [jsyIcon]="shareIcon" context="social"></svg>
            {{labels().share}}
          </button>
        }
        @if (destination()?.canCopy !== false) {
          <button #copyButton type="button" jsyButton [variant]="destination()?.canShare ? 'default' : 'primary'"
            [attr.aria-disabled]="busy() || null" (click)="copy(address, copyButton)">
            <svg [jsyIcon]="copyIcon" context="social"></svg>
            {{labels().copy}}
          </button>
        }
        <output>{{message()}}</output>
      </div>
    } @else {
      <p role="status" tabindex="-1">{{labels().unavailable}}</p>
    }
  `,
})
export class JsySharing {
  protected readonly copyIcon: JsyIconData = core.copy;
  protected readonly shareIcon: JsyIconData = core.share;
  readonly resourceId = input.required<string>();
  readonly controlId = input.required<string>();
  readonly destinations = input.required<readonly JsyShareDestination[]>();
  readonly labels = input.required<JsySharingLabels>();
  readonly selectedScope = input<string | null>(null);
  readonly scopeRequested = output<string>();
  readonly copyRequested = output<JsyLinkCopyRequest>();
  readonly shareRequested = output<JsyShareRequest>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly destroy = inject(DestroyRef);
  private readonly index = computed(() => shareIndex(this.destinations()));
  protected readonly selected = linkedSignal<
    { resource: string; preferred: string | null },
    string | null
  >({
    source: () => ({ resource: this.resourceId(), preferred: this.selectedScope() }),
    computation: (next, previous): string | null => {
      if (
        previous &&
        previous.source.resource === next.resource &&
        previous.source.preferred === next.preferred &&
        previous.value != null
      )
        return previous.value;
      return next.preferred ?? this.destinations()[0]?.id ?? null;
    },
  });
  protected readonly destination = computed(() => this.index().get(this.selected() ?? ""));
  protected readonly preview = computed(() => shareSnapshot(this.resourceId(), this.destination()));
  private readonly state = linkedSignal<Feedback | Pending>(() => {
    this.preview();
    return "idle";
  });
  protected readonly busy = computed(() => typeof this.state() === "object");
  protected readonly message = computed(() => {
    const state = this.state();
    if (state === "idle") return "";
    return this.labels()[typeof state === "string" ? state : state.kind];
  });

  // Removing the last alternative can also remove the focused choice or action.
  protected restoreFocus(event: FocusEvent) {
    if (event.relatedTarget) return;
    const origin = event.target as HTMLElement;
    queueMicrotask(() => {
      if (origin.isConnected || !this.host.isConnected) return;
      const doc = this.host.ownerDocument;
      if (doc.activeElement !== doc.body) return;
      const field = this.host.querySelector<HTMLElement>("input[readonly]");
      const fallback =
        field ?? this.host.querySelector<HTMLElement>('input[type="radio"], p[role="status"]');
      fallback?.focus();
    });
  }

  protected choose(id: string) {
    if (id === this.selected() || !this.index().has(id)) return;
    this.selected.set(id);
    this.state.set("idle");
    this.scopeRequested.emit(id);
  }

  private finish(attempt: Pending, outcome: Feedback) {
    if (this.destroy.destroyed || this.state() !== attempt) return false;
    this.state.set(outcome);
    return true;
  }

  protected copy(address: HTMLInputElement, button: HTMLButtonElement) {
    const link = this.preview();
    if (
      !link ||
      this.busy() ||
      this.destination()?.canCopy === false ||
      address.value !== link.address
    )
      return;
    const attempt: Pending = { kind: "copying" };
    this.state.set(attempt);
    this.copyRequested.emit({
      ...link,
      complete: (result) => {
        if (!this.finish(attempt, result === "copied" ? "copied" : "manual") || result === "copied")
          return;
        const doc = address.ownerDocument;
        if (doc.activeElement !== button && doc.activeElement !== doc.body) return;
        address.focus();
        address.select();
      },
    });
  }

  protected share(address: HTMLInputElement) {
    const link = this.preview();
    if (!link || this.busy() || !this.destination()?.canShare || address.value !== link.address)
      return;
    const attempt: Pending = { kind: "sharing" };
    this.state.set(attempt);
    this.shareRequested.emit({
      ...link,
      complete: (result) => {
        this.finish(attempt, result === "cancelled" ? "idle" : result);
      },
    });
  }
}
