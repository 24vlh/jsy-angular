import { JsyButton } from "@24vlh/jsy-angular";
import { JsyCodeBlock } from "@24vlh/jsy-angular/operations";
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  Injector,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
  viewChildren,
} from "@angular/core";
import { current, lifetime, type Report } from "./panel";
import { time } from "./presentation";
import { ProfileEditor } from "./profile-editor";
import {
  clientSettings,
  issue,
  type Profile,
  type ProfileChange,
  type Role,
  roles,
} from "./profile-state";

@Component({
  selector: "panel-profile",
  imports: [JsyButton, JsyCodeBlock, ProfileEditor],
  templateUrl: "./profile.html",
  host: { class: "jsy-stack", "(document:copy)": "guardSelection($event)" },
})
export class ClientProfile {
  readonly profile = input.required<Profile>();
  readonly gateway = input.required<Report>();
  readonly now = input.required<number>();
  readonly permitted = input.required<boolean>();
  readonly apply = output<ProfileChange>();
  readonly check = output<Role>();
  private readonly injector = inject(Injector);
  private readonly destroy = inject(DestroyRef);
  private readonly listing = viewChild(JsyCodeBlock);
  private readonly block = viewChild(JsyCodeBlock, { read: ElementRef });
  private readonly actions = viewChildren<ElementRef<HTMLButtonElement>>("checkRole");
  private readonly editor = viewChild("editor", { read: ElementRef });
  private readonly title = viewChild.required<ElementRef<HTMLElement>>("title");
  private readonly edits = viewChildren<ElementRef<HTMLButtonElement>>("change");
  private openedFrom: Role = "Directory";
  protected readonly editing = signal(false);
  protected readonly time = time;
  protected readonly ready = computed(() => current(this.gateway(), this.now()));
  protected readonly checks = computed(() =>
    roles.map((role) => ({
      role,
      report: this.profile().reports[role],
      reason: issue(this.profile(), this.gateway(), role, this.now()),
    })),
  );
  protected readonly problems = computed(() => this.checks().filter((item) => item.reason));
  protected readonly settings = computed(() => this.read(this.now()));
  protected readonly editable = computed(() => this.permitted() && !!this.settings());
  protected readonly labels = { wrap: "Wrap", copy: "Copy settings" };
  // A new role report or a new gateway reading invalidates even a late clipboard reply.
  private readonly context = computed(() => ({
    profile: this.profile(),
    gateway: this.gateway(),
    editing: this.editing(),
    settings: this.settings(),
  }));
  protected readonly copyStatus = linkedSignal(() => {
    this.context();
    return "";
  });

  constructor() {
    afterNextRender(() => this.title().nativeElement.focus());
  }
  private read(now: number) {
    const gateway = this.gateway();
    return clientSettings(this.profile(), gateway, now, gateway.observedAt + lifetime);
  }
  protected inspect(role: Role) {
    this.actions()[roles.indexOf(role)]?.nativeElement.focus();
  }
  protected edit(role: Role) {
    if (!this.editable() || !this.read(Date.now())) return;
    this.openedFrom = role;
    this.editing.set(true);
    afterNextRender(() => this.editor()?.nativeElement.focus(), { injector: this.injector });
  }
  protected cancel() {
    this.editing.set(false);
    afterNextRender(
      () => {
        const button = this.edits()[roles.indexOf(this.openedFrom)]?.nativeElement;
        if (button && !button.disabled) button.focus();
        else this.title().nativeElement.focus();
      },
      { injector: this.injector },
    );
  }
  protected submit(change: ProfileChange) {
    this.editing.set(false);
    this.apply.emit(change);
    afterNextRender(() => this.title().nativeElement.focus(), { injector: this.injector });
  }
  // A keyboard copy may arrive between report expiry and the next screen refresh.
  protected guardSelection(event: Event) {
    const block: HTMLElement | undefined = this.block()?.nativeElement;
    if (block?.ownerDocument.getSelection()?.containsNode(block, true) && !this.read(Date.now()))
      event.preventDefault();
  }
  protected async copy(text: string) {
    const context = this.context();
    if (this.copyStatus() === "Copying…" || context.editing || this.read(Date.now()) !== text)
      return;
    this.copyStatus.set("Copying…");
    const stillCurrent = () =>
      !this.destroy.destroyed && context === this.context() && text === this.read(Date.now());
    try {
      await navigator.clipboard.writeText(text);
      if (stillCurrent()) this.copyStatus.set("Settings copied");
    } catch {
      if (!stillCurrent()) return;
      this.copyStatus.set("Use your keyboard to copy the selected settings.");
      this.listing()?.selectSource();
    }
  }
}
