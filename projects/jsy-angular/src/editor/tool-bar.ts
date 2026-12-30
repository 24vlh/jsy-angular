import { expandIcon, eyeIcon } from "@24vlh/jsy-css/icons/core.js";
import { DOCUMENT } from "@angular/common";
import {
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChildren,
} from "@angular/core";
import { JsyButton } from "../button";
import { injectDrawNow } from "../draw-now";
import { isApple, shortcutAria, shortcutKeys } from "../find/shortcut-state";
import { JsyIcon } from "../icon";
import type { JsyEditorLabels } from "../labels";
import { TOOL_ICONS } from "./tool-icons";
import type { JsyEditorTool } from "./writing-state";

/** The keys of a tool. The others have none, because browsers use most of them. */
export const TOOL_KEYS: Readonly<Partial<Record<JsyEditorTool, string>>> = {
  bold: "Mod+B",
  italic: "Mod+I",
  bullets: "Mod+Shift+8",
  numbers: "Mod+Shift+7",
  link: "Mod+K",
};

const GROUPS: readonly (readonly JsyEditorTool[])[] = [
  ["heading", "bold", "italic"],
  ["bullets", "numbers", "quote"],
  ["link", "picture", "code"],
];

/** Every tool, in the order of the bar. */
export const EDITOR_TOOLS: readonly JsyEditorTool[] = GROUPS.flat();

/** The tools above the text. They are one stop for the Tab key, and the arrow keys walk. */
@Component({
  selector: "div[jsyEditorBar]",
  imports: [JsyButton, JsyIcon],
  host: {
    class: "jsy-editor__bar",
    role: "toolbar",
    "[attr.aria-label]": "words().tools",
    "[attr.aria-controls]": "controls()",
    // A press on a tool takes nothing from the text: no focus, no choice and no keyboard of a phone.
    "(mousedown)": "$event.preventDefault()",
    "(focusin)": "enter($event)",
    "(keydown)": "walk($event)",
  },
  template: `
    @for (group of groups(); track $index) {
      @if ($index) { <span class="jsy-separator jsy-separator--upright"></span> }
      @for (tool of group; track tool.id) {
        <button #stop jsyButton type="button" variant="quiet" class="jsy-button--icon" [attr.aria-label]="tool.name"
          [title]="tool.title" [attr.aria-keyshortcuts]="tool.keys" [tabIndex]="tool.place === at() ? 0 : -1"
          [softDisabled]="fixed()" (click)="used.emit(tool.id)"><svg [jsyIcon]="tool.icon"></svg></button>
      }
    }
    <div class="jsy-editor__end">
      <button #stop jsyButton type="button" variant="quiet" [attr.aria-pressed]="previewing()"
        [tabIndex]="count() === at() ? 0 : -1" (click)="previewed.emit(!previewing())">
        <svg [jsyIcon]="previewIcon"></svg>{{ words().preview }}</button>
      <button #stop jsyButton type="button" variant="quiet" class="jsy-button--icon" [attr.aria-pressed]="full()"
        [attr.aria-label]="full() ? words().leave : words().fill" [title]="full() ? words().leave : words().fill"
        [tabIndex]="count() + 1 === at() ? 0 : -1" (click)="filled.emit(!full())"><svg [jsyIcon]="fillIcon"></svg></button>
    </div>
  `,
})
export class EditorBar {
  readonly tools = input.required<readonly JsyEditorTool[]>();
  readonly words = input.required<JsyEditorLabels>();
  /** The ID of the text. */
  readonly controls = input.required<string>();
  /** Nobody may change the text. The preview and the full window stay. */
  readonly fixed = input.required<boolean>();
  readonly previewing = input.required<boolean>();
  readonly full = input.required<boolean>();
  readonly used = output<JsyEditorTool>();
  readonly previewed = output<boolean>();
  readonly filled = output<boolean>();

  protected readonly previewIcon = eyeIcon;
  protected readonly fillIcon = expandIcon;
  private readonly apple = isApple(inject(DOCUMENT).defaultView);
  protected readonly groups = computed(() => {
    const words = this.words();
    let place = 0;
    return GROUPS.map((group) =>
      group
        .filter((id) => this.tools().includes(id))
        .map((id) => {
          const keys = TOOL_KEYS[id];
          const name = words[id];
          return {
            id,
            name,
            icon: TOOL_ICONS[id],
            title: keys ? words.withKeys(name, shortcutKeys(keys, this.apple).join(" ")) : name,
            keys: keys ? shortcutAria(keys, this.apple) : null,
            place: place++,
          };
        }),
    ).filter((group) => group.length);
  });
  protected readonly count = computed(() => this.groups().flat().length);
  private readonly drawNow = injectDrawNow();
  private readonly stop = signal(0);
  /** The button that the Tab key finds. */
  protected readonly at = computed(() => Math.min(this.stop(), this.count() + 1));
  private readonly stops = viewChildren<unknown, ElementRef<HTMLButtonElement>>("stop", {
    read: ElementRef,
  });

  protected enter(event: FocusEvent) {
    const at = this.buttons().indexOf(event.target as HTMLButtonElement);
    if (at >= 0) this.stop.set(at);
  }

  protected walk(event: KeyboardEvent) {
    // The way back leads to this tool, also when the page is not drawn yet.
    if (event.key === "Tab") return this.drawNow();
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const buttons = this.buttons();
    const at = buttons.indexOf(event.target as HTMLButtonElement);
    const forward = buttons[0]?.matches(":dir(rtl)") ? -1 : 1;
    const step = { ArrowRight: forward, ArrowLeft: -forward }[event.key];
    const next = step ? at + step : { Home: 0, End: -1 }[event.key];
    if (at < 0 || next === undefined) return;
    event.preventDefault();
    buttons.at(next % buttons.length)?.focus();
  }

  private buttons() {
    return this.stops().map(({ nativeElement }) => nativeElement);
  }
}
