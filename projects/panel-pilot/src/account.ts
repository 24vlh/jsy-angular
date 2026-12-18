import { JsyButton, JsyDialog, JsyIcon } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import {
  JsyReview,
  type JsyReviewLabels,
  type JsyReviewSnapshot,
} from "@24vlh/jsy-angular/operations";
import core from "@24vlh/jsy-css/icons/core.json";
import {
  afterNextRender,
  Component,
  computed,
  type ElementRef,
  Injector,
  inject,
  input,
  output,
  signal,
  viewChild,
} from "@angular/core";
import { time } from "./presentation";
import { SessionList } from "./session-list";
import {
  type Client,
  clients,
  inventoryLifetime,
  type Response,
  readSessions,
  reconcile,
  responses,
  revoke,
  targets,
} from "./session-state";

const status = { active: "Active", expired: "Expired", revoked: "Revoked" };

function labels(name: string): JsyReviewLabels {
  return {
    open: `Review ${name}`,
    title: "Revoke another session",
    cancel: "Cancel",
    confirm: "Revoke session",
    current: "Current",
    proposed: "Proposed",
    inspect: "Refresh sessions",
    stale: "The session list changed. Refresh sessions and review again.",
    denied: "Refresh sessions before reviewing this device.",
    expired: "The session list expired. Refresh sessions and review again.",
    type: (phrase) => `Type ${phrase} to continue.`,
  };
}

@Component({
  selector: "panel-account",
  imports: [JsyIcon, JsyButton, JsyDialog, JsyField, JsyFieldControl, JsyReview],
  templateUrl: "./account.html",
})
export class Account {
  readonly icons = core;
  readonly now = input.required<number>();
  readonly servicesAvailable = input.required<boolean>();
  readonly signOut = output<void>();
  readonly leave = output<"overview" | "services">();
  private readonly injector = inject(Injector);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>("heading");
  private readonly refreshButton = viewChild<ElementRef<HTMLButtonElement>>("refreshButton");
  protected readonly signingOut = signal(false);
  private readonly list = inject(SessionList);
  protected readonly broken = this.list.broken;
  private sessions() {
    const current = this.list.value();
    if (!current) throw new Error("Missing session list.");
    return current;
  }
  protected readonly message = signal("");
  protected readonly response = signal("accepted");
  protected readonly responses = Object.entries(responses);
  protected readonly clients = clients;
  protected readonly time = time;
  protected readonly observed = computed(() => this.sessions().observed);
  protected readonly pending = computed(() => this.sessions().pending);
  protected readonly stale = computed(
    () => this.now() >= this.observed().observedAt + inventoryLifetime,
  );
  protected readonly rows = computed(() =>
    targets.map((id) => {
      const { states, version, observedAt } = this.observed();
      const client = clients[id];
      const review: JsyReviewSnapshot = {
        reviewId: version,
        target: `${client.name} · ${client.reference}`,
        actor: "Operator",
        scope: "Harbour gateway · GW-07",
        revision: `List ${version} · ${time(observedAt)}`,
        changes: [{ label: client.app, current: "Active", proposed: "Revoke access" }],
        consequences: [
          "This device will need to sign in again. Your current tab stays signed in.",
          "Refresh sessions to verify the result before taking another action.",
        ],
        allowed: states[id] === "active" && !this.pending(),
        blockers: [],
        expiresAt: observedAt + inventoryLifetime,
      };
      return { id, ...client, review, labels: labels(client.name), status: status[states[id]] };
    }),
  );

  constructor() {
    this.list.open();
    afterNextRender(() => this.heading().nativeElement.focus());
  }
  protected request(id: Client, version: number, reply: string) {
    if (this.broken()) return;
    this.message.set("");
    const current = this.sessions();
    const next = revoke(current, id, version, reply as Response, Date.now());
    if (next === current) this.message.set("Refresh sessions and review the current list.");
    else {
      this.list.save(next);
      this.response.set("accepted");
    }
    afterNextRender(() => this.refreshButton()?.nativeElement.focus(), { injector: this.injector });
  }
  protected refresh() {
    if (this.broken()) return;
    const current = this.sessions();
    const now = Date.now();
    const next = reconcile(current, readSessions(current, now), now);
    if (next === current) {
      this.message.set("No newer session list arrived. Refresh again.");
      return;
    }
    const target = current.pending?.target;
    this.list.save(next);
    if (!target) this.message.set("Session list refreshed.");
    else {
      const name = clients[target].name;
      this.message.set(
        {
          active: `${name} is still active. Review it again before retrying.`,
          expired: `${name} expired independently. No revocation was needed.`,
          revoked: `${name} access revoked. This tab is still signed in.`,
        }[next.observed.states[target]],
      );
    }
  }
}
