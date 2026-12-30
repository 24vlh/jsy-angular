import { JsyButton } from "@24vlh/jsy-angular";
import {
  JsyField,
  JsyFieldControl,
  JsyFieldGroup,
  JsyFormStep,
  JsyGuidedForm,
  type JsyReviewRequest,
} from "@24vlh/jsy-angular/forms";
import {
  afterNextRender,
  Component,
  computed,
  type ElementRef,
  Injector,
  inject,
  type OnDestroy,
  signal,
  viewChild,
} from "@angular/core";
import { type Plan, ReportPlanService, type snapshot } from "./report-plan.service";

@Component({
  selector: "report-plan",
  imports: [JsyButton, JsyField, JsyFieldControl, JsyFieldGroup, JsyFormStep, JsyGuidedForm],
  providers: [ReportPlanService],
  templateUrl: "./report-plan.component.html",
})
export class ReportPlan implements OnDestroy {
  private readonly injector = inject(Injector);
  private readonly advanceButton =
    viewChild.required<ElementRef<HTMLButtonElement>>("advanceButton");
  private readonly title = viewChild.required<ElementRef<HTMLInputElement>>("title");
  readonly guide = viewChild.required(JsyGuidedForm);
  readonly current = signal("details");
  private readonly store = inject(ReportPlanService);
  readonly draft = this.store.draft;
  readonly revision = signal(0);
  readonly team = computed(() => this.draft().destination === "Team folder");
  readonly allowed = computed(() => {
    switch (this.current()) {
      case "details":
        return this.team() ? ["folder"] : [];
      case "review":
        return this.team() ? ["details", "folder"] : ["details"];
      default:
        return ["details"];
    }
  });
  readonly nameError = signal<string | null>(null);
  readonly folderError = signal<string | null>(null);
  readonly reviewed = signal<({ revision: number } & ReturnType<typeof snapshot>) | null>(null);
  readonly saved = this.store.saved;
  readonly status = signal("");
  readonly sample = this.store.sample;
  readonly importError = signal<string | null>(null);
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();

  edit(change: Partial<Plan>) {
    this.draft.update((plan) => ({ ...plan, ...change }));
    this.revision.update((n) => n + 1);
    this.reviewed.set(null);
    this.status.set("");
    this.nameError.set(null);
    this.folderError.set(null);
  }

  toggle(extra: string, checked: boolean) {
    const extras = this.draft().extras;
    this.edit({
      extras: ["Map", "Chart"].filter((item) => (item === extra ? checked : extras.includes(item))),
    });
  }

  navigate(step: string) {
    this.status.set("");
    this.reviewed.set(null);
    this.current.set(step);
  }

  private reject(step: string, text: string) {
    this.navigate(step);
    (step === "details" ? this.nameError : this.folderError).set(text);
    this.guide().focusError();
  }

  advance(event: Event) {
    event.preventDefault();
    const form = this.guide();
    if (form.pending() || this.current() === "saved") return;
    if (this.current() === "review") {
      const review = this.reviewed();
      if (review?.revision !== this.revision()) return;
      this.saved.set(review);
      this.draft.set(review.plan);
      this.current.set("saved");
      return;
    }
    if (!this.draft().name.trim()) return this.reject("details", "Enter a report name.");
    if (this.team()) {
      if (this.current() === "details") return form.requestStep("folder");
      if (!this.draft().folder) return this.reject("folder", "Choose a team folder.");
    }
    form.requestReview();
  }

  check(request: JsyReviewRequest) {
    const plan = this.draft();
    const taken = plan.name.trim().toLowerCase() === "tide log";
    this.status.set("");
    const timer = setTimeout(
      () => {
        this.timers.delete(timer);
        if (!this.guide().finishReview(request) || request.revision !== this.revision()) return;
        if (taken) return this.reject("details", "Tide log is in use. Choose another name.");
        this.reviewed.set({ revision: request.revision, ...this.store.snapshot(plan) });
        this.current.set("review");
      },
      taken ? 2200 : 1000,
    );
    this.timers.add(timer);
  }

  restore() {
    const saved = this.saved();
    if (!saved) return;
    this.edit(saved.plan);
    this.navigate("saved");
  }

  cancelled() {
    this.status.set("Check cancelled. Your draft is here.");
    afterNextRender(() => this.advanceButton().nativeElement.focus(), { injector: this.injector });
  }

  load(source: HTMLTextAreaElement, importer: HTMLDetailsElement) {
    let plan: Plan;
    try {
      plan = this.store.read(source.value);
    } catch (error) {
      this.status.set("");
      source.focus();
      this.importError.set(`${(error as Error).message} Your plan is unchanged.`);
      return;
    }
    this.importError.set(null);
    this.edit(plan);
    importer.open = false;
    afterNextRender(() => this.title().nativeElement.focus(), { injector: this.injector });
    this.navigate("details");
    this.status.set("Plan imported. Check the details before saving.");
  }

  ngOnDestroy() {
    for (const timer of this.timers) clearTimeout(timer);
  }
}
