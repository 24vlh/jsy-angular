import { JsyButton } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { JsyMetric, type JsyMetricSnapshot } from "@24vlh/jsy-angular/operations";
import {
  afterNextRender,
  Component,
  computed,
  type ElementRef,
  input,
  model,
  signal,
  viewChild,
} from "@angular/core";
import { lifetime, type Report } from "./panel";
import { time } from "./presentation";
import {
  assess,
  certificates,
  reportCertificate,
  results,
  type Scope,
  sampleSignIn,
  sources,
  type Trust,
} from "./trust-state";

const day = (at: number) =>
  new Date(at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

@Component({
  selector: "panel-trust",
  imports: [JsyButton, JsyField, JsyFieldControl, JsyMetric],
  templateUrl: "./trust.html",
  host: { class: "jsy-stack" },
})
export class RemoteAccess {
  readonly gateway = input.required<Report>();
  readonly now = input.required<number>();
  readonly state = model.required<Trust>();
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>("heading");
  private readonly changed = signal(Date.now());
  protected readonly time = time;
  protected readonly names = { local: "Local network", outside: "Outside network" };
  protected readonly sources = sources;
  protected readonly outcomes = Object.entries(results);
  protected readonly reports = Object.entries(certificates);
  protected readonly check = computed(() => this.evaluate(Math.max(this.now(), this.changed())));
  protected readonly metric = computed<JsyMetricSnapshot>(() => {
    const cert = this.state().certificate;
    const source = {
      label: "Panel certificate",
      source: this.gateway().device,
      sourceId: "GW-07/certificate",
    };
    if (!cert)
      return {
        ...source,
        availability: "missing",
        reading: null,
        status: "Unknown",
        reason: "No certificate was reported. Both routes need a fresh report.",
      };
    const status = this.check().trust;
    const current = status === "In date";
    return {
      ...source,
      ...(current
        ? {
            availability: "current" as const,
            reason: "Local and outside sign-ins are checked separately.",
          }
        : {
            availability: "stale" as const,
            reason:
              status === "Different gateway or boot"
                ? "The gateway restarted or changed after this report. Read a new certificate report."
                : "Have the administrator check the certificate privately. Read a new report afterwards.",
          }),
      status,
      reading: {
        value: `C-${cert.serial}`,
        observedAt: new Date(cert.issuedAt).toISOString(),
        time: `Issued ${day(cert.issuedAt)}`,
        age: `${status === "Expired" ? "Ended" : "Expires"} ${day(cert.expiresAt)}`,
      },
    };
  });
  constructor() {
    afterNextRender(() => this.heading().nativeElement.focus());
  }
  private evaluate(now: number) {
    return assess(this.state(), this.gateway(), now, lifetime);
  }
  protected read(value: string) {
    const now = Date.now();
    if (!Object.hasOwn(certificates, value) || !this.evaluate(now).connected) return;
    this.changed.set(now);
    this.state.set(
      reportCertificate(this.state(), this.gateway(), value as keyof typeof certificates, now),
    );
  }
  protected observe(scope: Scope, value: string) {
    const now = Date.now();
    if (
      !Object.hasOwn(results, value) ||
      !this.evaluate(now).routes.some((row) => row.scope === scope && row.allowed)
    )
      return;
    const observation = sampleSignIn(
      this.state(),
      this.gateway(),
      scope,
      value as keyof typeof results,
      now,
    );
    this.changed.set(now);
    this.state.update((previous) => ({
      ...previous,
      observations: { ...previous.observations, [scope]: observation },
    }));
  }
  protected confirmFallback(value: string) {
    const at = Date.now();
    if (!this.evaluate(at).connected) return;
    const { device, boot } = this.gateway();
    this.changed.set(at);
    this.state.update((previous) => ({
      ...previous,
      fallback: { at, device, boot, available: value === "confirmed" },
    }));
  }
}
