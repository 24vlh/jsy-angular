import { searchIcon } from "@24vlh/jsy-css/icons/core.js";
import { DOCUMENT } from "@angular/common";
import {
  ApplicationRef,
  afterNextRender,
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  type ElementRef,
  Injectable,
  inject,
  input,
  linkedSignal,
  numberAttribute,
  output,
  signal,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import { composes } from "../composing";
import { JsyDialog } from "../dialog";
import { JsyIcon, type JsyIconData } from "../icon";
import { injectLabels, type JsyCommandLabels, type JsySearchLabels } from "../labels";
import { JSY_FOLLOW_LINK } from "../links";
import { sameList, sameRecord } from "../same";
import {
  isApple,
  shortcutAria,
  shortcutKeys,
  shortcutPressed,
  shortcutWrites,
} from "./shortcut-state";
import { JsySuggestionForm } from "./suggestion-form";
import type { JsySuggestion, JsySuggestionSource } from "./suggestion-state";

/** Pages and commands of the whole application, with those of the page that is open. */
@Injectable({ providedIn: "root" })
export class JsyCommands {
  private readonly sources = signal<
    readonly { readonly commands: () => readonly JsySuggestion[] }[]
  >([], {
    equal: sameList,
  });
  private readonly asked = signal<{ readonly query: string } | null>(null, { equal: sameRecord });
  readonly all = computed(() => this.sources().flatMap((source) => source.commands()));
  readonly opened = computed(() => this.asked() !== null);
  /** @internal */
  readonly request = this.asked.asReadonly();
  /** @internal The keys that work now. Null while no dialog is on the page. */
  readonly shortcut = signal<string | null>(null);

  open(query = "") {
    this.asked.set({ query });
  }

  close() {
    this.asked.set(null);
  }

  /** The function may read signals. Call what it returns to take the commands away again. */
  add(commands: () => readonly JsySuggestion[]) {
    // The page that opened last has the first word.
    const own = { commands };
    this.sources.update((sources) => [own, ...sources]);
    return () => this.sources.update((sources) => sources.filter((source) => source !== own));
  }
}

/** Offer commands while the component that calls this is on the page. */
export function pageCommands(commands: () => readonly JsySuggestion[]) {
  inject(DestroyRef).onDestroy(inject(JsyCommands).add(commands));
}

/** Go to a page or run a command from the keyboard. Put it once into the application. */
@Component({
  selector: "jsy-command-dialog",
  imports: [JsyButton, JsyDialog, JsySuggestionForm],
  template: `
    <dialog #dialog jsyDialog closeOutside class="jsy-search-dialog" [attr.aria-label]="words().title"
      [opened]="commands.opened()" (closeRequested)="commands.close()" (closed)="finish()">
      @if (mounted()) {
        <form jsySuggestionForm mode="dialog" [limit]="limit()" [label]="words().field"
          [placeholder]="words().placeholder" [options]="entries()" [source]="source()" [action]="action()"
          [labels]="searchLabels()" [(value)]="query" (chosen)="take($event)" (searched)="commands.close()">
          <button jsyButton type="button" variant="quiet" (click)="commands.close()">{{ words().close }}</button>
        </form>
      }
    </dialog>
  `,
})
export class JsyCommandDialog {
  /** Entries for every page. A page adds its own with pageCommands(). */
  readonly options = input<readonly JsySuggestion[]>([]);
  /** Finds more while people type, for example records on a server. */
  readonly source = input<JsySuggestionSource | null>(null);
  /** The page with all results, offered when nothing fits. */
  readonly action = input<string | null>(null);
  /** The keys that open the dialog. Mod is Ctrl, or Cmd on a Mac. Null needs a button. */
  readonly shortcut = input<string | null>("Mod+K");
  readonly limit = input(9, { transform: numberAttribute });
  readonly labels = input<Partial<JsyCommandLabels>>({});
  readonly searchLabels = input<Partial<JsySearchLabels>>({});
  readonly chosen = output<JsySuggestion>();

  protected readonly commands = inject(JsyCommands);
  protected readonly words = injectLabels(
    "commands",
    {
      title: "Go to or do",
      field: "Find a page or a command",
      placeholder: "Where to, or what to do?",
      close: "Close",
      pages: "Go to",
      commands: "Do",
    },
    this.labels,
  );
  protected readonly entries = computed(() =>
    [...this.commands.all(), ...this.options()].map((option) =>
      option.group === undefined
        ? { ...option, group: option.href ? this.words().pages : this.words().commands }
        : option,
    ),
  );
  // Every opening starts with new words. The last ones stay while the dialog leaves.
  protected readonly query = linkedSignal<{ readonly query: string } | null, string>({
    source: this.commands.request,
    computation: (request, last) => request?.query ?? last?.value ?? "",
  });
  // The list costs nothing until the first use and stays while the dialog leaves.
  protected readonly mounted = linkedSignal<boolean, boolean>({
    source: this.commands.opened,
    computation: (opened, last) => opened || !!last?.value,
  });
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>("dialog");
  private readonly form = viewChild(JsySuggestionForm);
  private readonly application = inject(ApplicationRef);
  private readonly document = inject(DOCUMENT);
  private readonly follow = inject(JSY_FOLLOW_LINK);
  private waiting: JsySuggestion | null = null;

  constructor() {
    const apple = isApple(this.document.defaultView);
    const listen = (event: KeyboardEvent) => this.press(event, apple);
    afterRenderEffect(() => this.commands.shortcut.set(this.shortcut()));
    afterNextRender(() => this.document.addEventListener("keydown", listen));
    inject(DestroyRef).onDestroy(() => {
      this.commands.shortcut.set(null);
      this.document.removeEventListener("keydown", listen);
    });
  }

  private press(event: KeyboardEvent, apple: boolean) {
    // A field that uses the same keys has answered already, for example with a link in a text.
    if (event.defaultPrevented || composes(event) || event.repeat) return;
    const target = event.target as HTMLElement;
    if (target.isContentEditable) return;
    const dialog = this.dialog().nativeElement;
    const modals = Array.from(this.document.querySelectorAll("dialog:modal"));
    if (modals.some((modal) => modal !== dialog)) return;
    const field = !!target.closest?.(
      "textarea, select, input:not([type=checkbox], [type=radio], [type=button], [type=submit])",
    );
    const pressed = (shortcut: string | null | undefined): shortcut is string => {
      if (!shortcut || !shortcutPressed(event, shortcut, apple)) return false;
      if (field && shortcutWrites(shortcut, apple)) return false;
      const taken = target.closest?.("[aria-keyshortcuts]:not(button, a)");
      const names = taken?.getAttribute("aria-keyshortcuts")?.split(/\s+/) ?? [];
      return !names.includes(shortcutAria(shortcut, apple));
    };
    if (pressed(this.shortcut())) {
      event.preventDefault();
      if (this.commands.opened()) this.form()?.select();
      else {
        this.commands.open();
        // The next key may follow at once and belongs into the field.
        this.application.tick();
      }
      return;
    }
    const option = this.entries().find((entry) => !entry.disabled && pressed(entry.shortcut));
    if (!option) return;
    event.preventDefault();
    if (option.href && !this.follow(option.href)) {
      const address = new URL(option.href, this.document.baseURI);
      if (/^https?:$/.test(address.protocol)) this.document.location.assign(address);
    }
    this.take(option);
  }

  protected take(option: JsySuggestion) {
    this.chosen.emit(option);
    if (!this.commands.opened()) return option.run?.();
    // The command may open a dialog of its own, so this one leaves first.
    this.waiting = option;
    this.commands.close();
  }

  protected finish() {
    const option = this.waiting;
    this.waiting = null;
    option?.run?.();
  }
}

/** A button that looks like a search field and opens the dialog. It names the keys that work. */
@Component({
  selector: "button[jsyOpenCommands]",
  imports: [JsyIcon],
  host: {
    type: "button",
    class: "jsy-search__field",
    "aria-haspopup": "dialog",
    "[attr.aria-keyshortcuts]": "keys().aria",
    "(click)": "commands.open()",
  },
  template: `
    <svg [jsyIcon]="icon"></svg>
    <span class="jsy-search__words"><ng-content/></span>
    <span class="jsy-search__shortcut jsy-keys">
      @for (key of keys().shown; track $index) { <kbd class="jsy-key">{{ key }}</kbd> }
    </span>
  `,
})
export class JsyOpenCommands {
  protected readonly icon: JsyIconData = searchIcon;
  protected readonly commands = inject(JsyCommands);
  private readonly apple = isApple(inject(DOCUMENT).defaultView);
  protected readonly keys = computed(() => {
    const shortcut = this.commands.shortcut();
    return shortcut
      ? { shown: shortcutKeys(shortcut, this.apple), aria: shortcutAria(shortcut, this.apple) }
      : { shown: [], aria: null };
  });
}
