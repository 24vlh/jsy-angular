import {
  ApplicationRef,
  Component,
  type ComponentRef,
  createComponent,
  EnvironmentInjector,
  Injectable,
  inject,
  type Signal,
  signal,
  untracked,
  viewChild,
  type WritableSignal,
} from "@angular/core";
import { type JsyAnnouncement, JsyAnnouncements } from "./announcements";
import { injectLabels } from "./labels";
import { Modals } from "./modals";
import { sameList, sameRecord } from "./same";

export interface JsyMessage {
  /** Give the same ID to replace an earlier message about the same thing. */
  readonly id?: string;
  readonly title: string;
  readonly message?: string;
  readonly tone?: JsyAnnouncement["tone"];
  /** One action, such as Undo. The message closes when it is used. */
  readonly action?: { readonly label: string; readonly run: () => void };
  /** Milliseconds. Errors and messages with "none" stay until someone closes them. */
  readonly duration?: number | "none";
}

export interface JsyMessageRef {
  readonly id: string;
  /** True until the message is closed, used or removed. */
  readonly open: Signal<boolean>;
  update(change: Partial<Omit<JsyMessage, "id">>): void;
  remove(): void;
}

interface Entry {
  readonly id: string;
  readonly message: WritableSignal<JsyMessage>;
  readonly open: WritableSignal<boolean>;
}

/** Long enough to read and to reach the action. The time stops under the pointer and with focus. */
export function messageDuration(message: JsyMessage) {
  if (message.duration !== undefined)
    return message.duration === "none" ? undefined : message.duration;
  if (message.tone === "error") return undefined;
  const words = `${message.title} ${message.message ?? ""}`.trim().split(/\s+/).length;
  return Math.max(message.action ? 10_000 : 5000, 2000 + words * 400);
}

@Component({
  selector: "jsy-messages",
  imports: [JsyAnnouncements],
  template: `
    <jsy-announcements class="jsy-toast-region--viewport" [label]="words().region" [entries]="entries()"
      (dismissRequested)="notify.remove($event)" (actionRequested)="notify.act($event)"/>
  `,
})
class Messages {
  protected readonly notify = inject(JsyNotify);
  protected readonly words = injectLabels("notify", { region: "Messages", dismiss: "Close" });
  readonly region = viewChild.required(JsyAnnouncements);

  protected entries(): readonly JsyAnnouncement[] {
    return this.notify.entries().map((entry) => {
      const message = entry.message();
      return {
        id: entry.id,
        title: message.title,
        message: message.message,
        tone: message.tone,
        urgency: message.tone === "error" ? "assertive" : "polite",
        actionLabel: message.action?.label,
        dismissLabel: this.words().dismiss,
        duration: messageDuration(message),
      };
    });
  }
}

/** Short messages about what just happened. A lasting problem belongs in the page. */
@Injectable({ providedIn: "root" })
export class JsyNotify {
  private readonly application = inject(ApplicationRef);
  private readonly injector = inject(EnvironmentInjector);
  private readonly modals = inject(Modals);
  private readonly list = signal<readonly Entry[]>([], { equal: sameList });
  private region?: ComponentRef<Messages>;
  /** A modal dialog makes the page behind it silent, so the messages move into the top one. */
  private settle = () => {};
  private last = 0;
  /** @internal */
  readonly entries = this.list.asReadonly();

  show(message: JsyMessage | string): JsyMessageRef {
    return untracked(() => {
      const content = typeof message === "string" ? { title: message } : message;
      this.mount();
      this.last += 1;
      const id = content.id ?? `message-${this.last}`;
      this.remove(id);
      const entry: Entry = {
        id,
        message: signal(content, { equal: sameRecord }),
        open: signal(true),
      };
      this.list.update((list) => [...list, entry]);
      return {
        id,
        open: entry.open.asReadonly(),
        update: (change) => entry.message.update((before) => ({ ...before, ...change })),
        remove: () => this.close((one) => one === entry),
      };
    });
  }

  remove(id: string) {
    this.close((entry) => entry.id === id);
  }

  /** @internal */
  act(id: string) {
    untracked(() => {
      const entry = this.list().find((item) => item.id === id);
      this.remove(id);
      entry?.message().action?.run();
    });
  }

  private close(which: (entry: Entry) => boolean) {
    const gone = untracked(this.list).filter(which);
    for (const entry of gone) entry.open.set(false);
    this.list.update((list) => list.filter((entry) => !gone.includes(entry)));
  }

  private mount() {
    if (this.region) {
      this.modals.look();
      return this.settle();
    }
    const region = createComponent(Messages, { environmentInjector: this.injector });
    this.region = region;
    this.application.attachView(region.hostView);
    // An empty region first. Screen readers announce only what arrives in a known one.
    region.changeDetectorRef.detectChanges();
    this.settle = this.modals.carry(region.location.nativeElement, () =>
      region.instance.region().moved(),
    );
  }
}
