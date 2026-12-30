import { copyIcon, downloadIcon } from "@24vlh/jsy-css/icons/core.js";
import {
  Component,
  computed,
  ElementRef,
  effect,
  Injector,
  inject,
  input,
  linkedSignal,
  model,
  untracked,
  viewChild,
} from "@angular/core";
import { askBeforeLeaving } from "../ask-before-leaving";
import { JsyButton } from "../button";
import { JsyConfirm } from "../confirm";
import { copyShown } from "../copy-shown";
import { JsyIcon, type JsyIconData } from "../icon";
import { uniqueId } from "../ids";
import { injectLabels, type JsyRecoveryCodesLabels } from "../labels";
import { printText } from "../print-text";
import { saveFile } from "../save-file";

const lines = (...all: readonly string[]) => all.join(`\n`);

/**
 * Recovery codes, which a person sees once. They can be copied, printed and saved, and the person
 * says that they have them. Until then closing the page asks first, and canLeave() does the same for
 * a dialog or a route. The codes are written nowhere else.
 */
@Component({
  selector: "jsy-recovery-codes",
  imports: [JsyButton, JsyIcon],
  host: { class: "jsy-stack" },
  template: `
    <ng-content><p>{{ words().explain }}</p></ng-content>
    <figure class="jsy-code">
      <figcaption class="jsy-code__header">
        <strong [id]="id">{{ words().title }}</strong>
        <div class="jsy-code__tools">
          <button jsyButton type="button" data-jsy-for="copy" (click)="copy()"><svg [jsyIcon]="copyIcon"></svg>{{ words().copy }}</button>
          <button jsyButton type="button" data-jsy-for="print" (click)="print()">{{ words().print }}</button>
          <button jsyButton type="button" data-jsy-for="save" (click)="save()"><svg [jsyIcon]="saveIcon"></svg>{{ words().save }}</button>
          <output>{{ message() }}</output>
        </div>
      </figcaption>
      <pre class="jsy-code__source" role="group" [attr.aria-labelledby]="id"><code #list>{{ text() }}</code></pre>
    </figure>
    <label class="jsy-choice">
      <input #have class="jsy-checkbox" type="checkbox" [checked]="kept()" (change)="kept.set(have.checked)">
      <span>{{ words().kept }}</span>
    </label>
  `,
})
export class JsyRecoveryCodes {
  readonly codes = input.required<readonly string[]>();
  /** Stands above the codes on paper and in the file. Nothing else there says what they open. */
  readonly application = input.required<string>();
  /** The person said that the codes are in a safe place. New codes start again. */
  readonly kept = model(false);
  readonly labels = input<Partial<JsyRecoveryCodesLabels>>({});

  protected readonly id = uniqueId("codes");
  protected readonly copyIcon: JsyIconData = copyIcon;
  protected readonly saveIcon: JsyIconData = downloadIcon;
  protected readonly words = injectLabels(
    "recoveryCodes",
    {
      title: "Recovery codes",
      explain:
        "Each code lets you in once when you cannot sign in as usual. You see them only now, so keep them away from the device that you sign in with.",
      copy: "Copy",
      copied: "Copied",
      manual: "Selected. Press Ctrl+C to copy.",
      print: "Print",
      save: "Save as a file",
      file: (application) => `${application} recovery codes.txt`,
      saved: (file) => `Look for ${file} in your downloads.`,
      kept: "I have kept them in a safe place",
      leaveTitle: "Leave without the codes?",
      leaveMessage: "Nobody can show them to you again. Without them you may not get back in.",
      leave: "Leave without them",
      stay: "Stay here",
    },
    this.labels,
  );
  protected readonly text = computed(() => lines(...this.codes()));
  private readonly list = viewChild.required<ElementRef<HTMLElement>>("list");
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly open = computed(() => !!this.codes().length && !this.kept());
  // What was done with other codes says nothing about these.
  private readonly result = linkedSignal<string, "copied" | "selected" | "saved" | null>({
    source: this.text,
    computation: () => null,
  });
  protected readonly message = computed(() => {
    const words = this.words();
    switch (this.result()) {
      case "copied":
        return words.copied;
      case "selected":
        return words.manual;
      case "saved":
        return words.saved(words.file(this.application()));
      default:
        return "";
    }
  });

  constructor() {
    let last: string | null = null;
    effect(() => {
      const text = this.text();
      if (last !== null && last !== text) untracked(() => this.kept.set(false));
      last = text;
    });
    effect((cleanup) => {
      if (this.result() !== "copied") return;
      const timer = setTimeout(() => this.result.set(null), 4000);
      cleanup(() => clearTimeout(timer));
    });
    askBeforeLeaving(this.open);
  }

  /** For canDeactivate of a route and for closing a dialog. Asks only while the codes are not kept. */
  canLeave(): boolean | Promise<boolean> {
    return untracked(() => {
      if (!this.open()) return true;
      const words = this.words();
      return this.injector.get(JsyConfirm).ask({
        title: words.leaveTitle,
        message: words.leaveMessage,
        tone: "negative",
        labels: { confirm: words.leave, cancel: words.stay },
      });
    });
  }

  protected async copy() {
    const result = await copyShown(this.list().nativeElement, this.text(), this.text);
    if (result) this.result.set(result);
  }

  protected print() {
    printText(this.host, this.application(), this.text());
  }

  protected save() {
    const application = this.application();
    saveFile({
      name: this.words().file(application),
      content: lines(application, "", ...this.codes(), ""),
    });
    this.result.set("saved");
  }
}
