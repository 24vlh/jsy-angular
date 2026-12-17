import { JsyButton } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl, JsyFormStep, JsyGuidedForm } from "@24vlh/jsy-angular/forms";
import {
  JsyReview,
  type JsyReviewLabels,
  type JsyReviewSnapshot,
} from "@24vlh/jsy-angular/operations";
import { Component, computed, input, linkedSignal, output, signal } from "@angular/core";
import { lifetime, type Report } from "./panel";
import {
  type Draft,
  deadline,
  differences,
  draftFor,
  type Profile,
  type ProfileChange,
  validate,
} from "./profile-state";

@Component({
  selector: "panel-profile-editor",
  imports: [JsyButton, JsyField, JsyFieldControl, JsyFormStep, JsyGuidedForm, JsyReview],
  templateUrl: "./profile-editor.html",
})
export class ProfileEditor {
  readonly profile = input.required<Profile>();
  readonly gateway = input.required<Report>();
  readonly allowed = input.required<boolean>();
  readonly apply = output<ProfileChange>();
  readonly cancel = output<void>();
  private readonly saved = computed(() => this.profile().settings);
  protected readonly draft = linkedSignal(() => draftFor(this.saved()));
  protected readonly step = signal("services");
  protected readonly revision = signal(1);
  protected readonly checked = computed(() => validate(this.draft()));
  protected readonly errors = computed(() => this.checked().errors);
  protected readonly labels: JsyReviewLabels = {
    open: "Review profile",
    title: "Review shared profile",
    confirm: "Apply to both roles",
    cancel: "Keep editing",
    current: "Current",
    proposed: "Proposed",
    inspect: "Check roles",
    stale: "The report changed. Check both roles and review again.",
    denied: "Check both roles before continuing.",
    expired: "A report expired. Check the gateway and both roles again.",
    type: (phrase) => `Type ${phrase} to continue.`,
  };
  protected readonly review = computed<JsyReviewSnapshot>(() => {
    const profile = this.profile();
    const gateway = this.gateway();
    const { settings, replace } = this.checked();
    const changes = differences(profile.settings, settings);
    if (replace)
      changes.push({ label: "Service passphrase", current: "Configured", proposed: "Replace" });
    return {
      reviewId: this.revision(),
      target: "Harbour gateway · GW-07",
      scope: "Directory and Relay",
      actor: "Operator",
      revision: `Profile ${profile.revision} · Report ${gateway.sequence}`,
      changes,
      consequences: [
        "Directory lookups and relayed transfers may pause while both services reload.",
        "Check each service against the new revision before copying client settings.",
      ],
      allowed: this.allowed(),
      blockers: [],
      expiresAt: deadline(profile, gateway.observedAt + lifetime),
    };
  });

  protected edit(change: Partial<Draft>) {
    this.draft.update((draft) => ({ ...draft, ...change }));
    this.revision.update((n) => n + 1);
  }
  protected access(value: string) {
    this.edit(value === "public" ? { access: "public" } : { access: "local", publicHost: "" });
  }
  protected credential(length: number) {
    this.edit({ credential: length === 0 ? "keep" : length < 8 ? "short" : "replace" });
  }

  protected next(form: JsyGuidedForm, field: HTMLInputElement) {
    if (field.value) this.credential(field.value.length);
    const errors = this.errors();
    if (errors.directoryPort || errors.relayPort || errors.credential) {
      form.focusError();
      return;
    }
    // A simulation needs only the replacement choice. Clear the native input
    // before leaving this step and keep its text out of every model.
    field.value = "";
    form.requestStep("access");
  }

  protected confirm(id: number) {
    const checked = this.checked();
    if (
      !this.allowed() ||
      id !== this.review().reviewId ||
      !checked.valid ||
      !this.review().changes.length
    )
      return;
    this.apply.emit({
      settings: checked.settings,
      replace: checked.replace,
      revision: this.profile().revision,
      sequence: this.gateway().sequence,
    });
  }
}
