import { JsyButton } from "@24vlh/jsy-angular";
import { JsyCodeBlock } from "@24vlh/jsy-angular/developer";
import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  Injector,
  inject,
  input,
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
  private readonly block = viewChild(JsyCodeBlock, { read: ElementRef });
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
  constructor() {
    afterNextRender(() => this.title().nativeElement.focus());
  }
  private read(now: number) {
    const gateway = this.gateway();
    return clientSettings(this.profile(), gateway, now, gateway.observedAt + lifetime);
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
  protected readonly copy = async (text: string) => {
    if (this.read(Date.now()) !== text) throw new Error("The settings changed.");
    await navigator.clipboard.writeText(text);
  };
}
