import { JsyButton, JsyConfirm, JsyNotify } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { JsyReview, type JsyReviewSnapshot } from "@24vlh/jsy-angular/operations";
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
import { addressOf } from "./pages";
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

const status = { active: "Active", expired: "Expired", revoked: "Ended" };

const labels = { open: "End session", title: "End another session", confirm: "End session" };

@Component({
  selector: "panel-account",
  imports: [JsyButton, JsyField, JsyFieldControl, JsyReview],
  templateUrl: "./account.html",
  host: { class: "jsy-stack jsy-stack--sections" },
})
export class Account {
  readonly now = input.required<number>();
  readonly signOut = output<void>();
  private readonly injector = inject(Injector);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>("heading");
  private readonly refreshButton = viewChild<ElementRef<HTMLButtonElement>>("refreshButton");
  private readonly confirm = inject(JsyConfirm);
  private readonly notify = inject(JsyNotify);
  private readonly list = inject(SessionList);
  protected readonly broken = this.list.broken;
  private sessions() {
    const current = this.list.value();
    if (!current) throw new Error("Missing session list.");
    return current;
  }
  protected readonly response = signal("accepted");
  protected readonly responses = Object.entries(responses);
  protected readonly clients = clients;
  protected readonly time = time;
  protected readonly addressOf = addressOf;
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
        changes: [{ label: client.app, current: "Active", proposed: "Ended" }],
        consequences: [
          "This device will need to sign in again. Your current tab stays signed in.",
          "Refresh sessions to verify the result before taking another action.",
        ],
        allowed: states[id] === "active" && !this.pending(),
        blockers: [],
        expiresAt: observedAt + inventoryLifetime,
      };
      return {
        id,
        ...client,
        review,
        labels,
        status: status[states[id]],
      };
    }),
  );

  constructor() {
    this.list.open();
    afterNextRender(() => this.heading().nativeElement.focus());
  }
  protected async leaveTab() {
    const confirmed = await this.confirm.ask({
      title: "Sign out of this tab?",
      message:
        "This closes Operator’s workspace. Other sessions stay unchanged. When you return, refresh sessions to verify any open request.",
      tone: "negative",
      labels: { confirm: "Sign out of this tab", cancel: "Stay signed in" },
    });
    if (confirmed) this.signOut.emit();
  }
  protected request(id: Client, version: number, reply: string) {
    if (this.broken()) return;
    const current = this.sessions();
    const next = revoke(current, id, version, reply as Response, Date.now());
    if (next === current) this.notify.show("Refresh sessions and review the current list.");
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
      this.notify.show("No newer session list arrived. Refresh again.");
      return;
    }
    const target = current.pending?.target;
    this.list.save(next);
    if (!target) this.notify.show("Session list refreshed.");
    else {
      const name = clients[target].name;
      this.notify.show(
        {
          active: `The session on ${name} is still active. End it again if you still want to.`,
          expired: `The session on ${name} had already expired by itself.`,
          revoked: `The session on ${name} has ended. This tab is still signed in.`,
        }[next.observed.states[target]],
      );
    }
  }
}
