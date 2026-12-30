import { DOCUMENT, isPlatformBrowser, NgTemplateOutlet } from "@angular/common";
import {
  afterNextRender,
  afterRenderEffect,
  Component,
  computed,
  contentChild,
  DestroyRef,
  Directive,
  type ElementRef,
  Injector,
  inject,
  input,
  model,
  PLATFORM_ID,
  signal,
  TemplateRef,
  untracked,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import { composes } from "../composing";
import { isApple, shortcutPressed } from "../find/shortcut-state";
import { JsyField, JsyFieldControl } from "../forms/field";
import { FORM_SESSION_WORDS, type JsyFormSession } from "../forms/form-session";
import { JsySaveStatus, savingText } from "../forms/form-status";
import { JsyValueControl, optionalNumber } from "../forms/value-control";
import { injectLabels, type JsyEditorLabels } from "../labels";
import { injectNumbers } from "../operations/format";
import { QuestionLine } from "../question-line";
import { restOthers } from "../rest-others";
import { AddressQuestion, type JsyEditorTarget } from "./address-question";
import { JsyMarkdown } from "./markdown";
import { EDITOR_TOOLS, EditorBar, TOOL_KEYS } from "./tool-bar";
import {
  continueLine,
  countWords,
  type JsyEditorTool,
  markLines,
  markWords,
  minutesToRead,
  pasteChange,
  placeAddress,
  type TextChange,
} from "./writing-state";

export interface JsyEditorPreviewContext {
  readonly $implicit: string;
}

/** Your own preview, so that a person sees what will be published. It gets the text. */
@Directive({ selector: "ng-template[jsyEditorPreview]" })
export class JsyEditorPreview {
  /** @internal */
  readonly template = inject<TemplateRef<JsyEditorPreviewContext>>(TemplateRef);

  static ngTemplateContextGuard(
    _: JsyEditorPreview,
    context: unknown,
  ): context is JsyEditorPreviewContext {
    return true;
  }
}

/** The preview follows the text, but not every single letter of a long one. */
const PREVIEW_PAUSE = 200;

const ENGLISH: JsyEditorLabels = {
  tools: "Format the text",
  heading: "Heading",
  bold: "Bold",
  italic: "Italic",
  bullets: "List",
  numbers: "Numbered list",
  quote: "Quote",
  link: "Link",
  picture: "Picture",
  code: "Code",
  withKeys: (tool, keys) => `${tool} (${keys})`,
  preview: "Preview",
  fill: "Fill the window",
  leave: "Leave the full window",
  words: (text, count) => (count === 1 ? "1 word" : `${text} words`),
  minutes: (text, count) => (count === 1 ? "1 minute to read" : `${text} minutes to read`),
  used: (used, limit) => `${used} of ${limit} characters`,
  over: (text, count) => (count === 1 ? "1 character too many" : `${text} characters too many`),
  linkTitle: "Insert a link",
  pictureTitle: "Insert a picture",
  linkWords: "Words",
  address: "Address",
  wrongAddress: "Use an address that starts with https:// or with a slash.",
  description: "Description",
  descriptionHint: "For people who cannot see it.",
  insert: "Insert",
  cancel: "Cancel",
};

/**
 * A text with headings, lists and links, stored as plain Markdown. The tools write characters into
 * the field and nothing else, so Undo takes them back. A form session saves it and keeps the draft.
 */
@Component({
  selector: "jsy-editor",
  imports: [
    EditorBar,
    JsyButton,
    JsyField,
    JsyFieldControl,
    JsyMarkdown,
    JsySaveStatus,
    NgTemplateOutlet,
  ],
  template: `
    <jsy-field [controlId]="controlId()" [label]="label()" [hint]="hint()" [warning]="warning()" [error]="error()"
      [errors]="failing()" [touched]="true" [optional]="optional()">
      <section #frame class="jsy-editor" ngProjectAs="[jsyFieldControl]" [attr.aria-label]="label()"
        [attr.data-jsy-view]="previewShown() ? 'preview' : 'write'" [attr.popover]="full() ? 'manual' : null"
        (keydown)="press($event)" (focusout)="leaving($event)">
        <div jsyEditorBar [tools]="tools()" [words]="words()" [controls]="controlId()" [fixed]="fixed()"
          [previewing]="previewShown()" [full]="full()" (used)="use($event)" (previewed)="previewShown.set($event)"
          (filled)="fill($event)"></div>
        <div class="jsy-editor__panes">
          <textarea #field jsyFieldControl class="jsy-editor__text" spellcheck="true" [attr.name]="name() || null"
            [aria-describedby]="controlId() + '-count'" [attr.placeholder]="placeholder()" [disabled]="disabled()"
            [readOnly]="readonly()" [required]="required()" [textContent]="server ? value() : ''" (input)="typed($event)"
            (keydown.enter)="enter($event)" (paste)="paste($event)" (scroll)="follow()"></textarea>
          <section #view class="jsy-editor__preview" [attr.aria-label]="words().preview" [attr.tabindex]="previewShown() ? 0 : null">
            @if (previewShown()) {
              @if (own(); as own) {
                <ng-container [ngTemplateOutlet]="own.template" [ngTemplateOutletContext]="{ $implicit: shown() }"/>
              } @else { <jsy-markdown newTab [text]="shown()" [level]="previewLevel()"/> }
            }
          </section>
        </div>
        <div class="jsy-editor__footer">
          <span class="jsy-editor__count" [id]="controlId() + '-count'">{{ note() }}</span>
          @if (session(); as session) {
            <jsy-save-status quiet [session]="session"/>
            <button jsyButton type="button" [busy]="session.state() === 'saving'" [softDisabled]="session.state() === 'conflict'"
              (click)="save()">{{ session.state() === "failed" ? saving().retry : saving().save }}</button>
          }
        </div>
        <output class="jsy-sr-only">{{ spoken() }}</output>
      </section>
    </jsy-field>
  `,
})
export class JsyEditor extends JsyValueControl {
  /** The text in Markdown. */
  readonly value = model("");
  /** The most characters that fit. Nothing is cut off. The rule of the same name in Signal Forms sets it too. */
  readonly maxLength = input<number | undefined, unknown>(undefined, { transform: optionalNumber });
  readonly placeholder = input<string | null>(null);
  /** The tools that your text may use. */
  readonly tools = input<readonly JsyEditorTool[]>(EDITOR_TOOLS);
  /** Shows the state of saving and the button for it. The session of a form saves and keeps the draft. */
  readonly session = input<JsyFormSession<unknown> | null>(null);
  /** Your own way to find or upload a picture. Without it the editor asks for an address. */
  readonly choosePicture = input<(() => Promise<JsyEditorTarget | null>) | null>(null);
  readonly previewShown = model(false);
  /** The level of the largest heading in the preview. */
  readonly previewLevel = input(3);
  readonly labels = input<Partial<JsyEditorLabels>>({});

  protected readonly words = injectLabels("editor", ENGLISH, this.labels);
  protected readonly saving = injectLabels("formSession", FORM_SESSION_WORDS);
  protected readonly own = contentChild(JsyEditorPreview);
  protected readonly server = !isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly fixed = computed(() => this.disabled() || this.readonly());
  protected readonly full = signal(false);
  /** The text that the preview shows. */
  protected readonly shown = computed(() => this.drawn() ?? untracked(this.value));
  private readonly drawn = signal<string | null>(null);
  private readonly numbers = injectNumbers();
  private readonly page = inject(DOCUMENT);
  private readonly apple = isApple(this.page.defaultView);
  private readonly injector = inject(Injector);
  private readonly questions = new QuestionLine();
  private readonly frame = viewChild.required<ElementRef<HTMLElement>>("frame");
  private readonly field = viewChild.required<ElementRef<HTMLTextAreaElement>>("field");
  private readonly view = viewChild.required<ElementRef<HTMLElement>>("view");
  private readonly excess = computed(() =>
    Math.max(0, this.value().length - (this.maxLength() ?? Number.POSITIVE_INFINITY)),
  );
  private readonly over = computed(() => this.excess() > 0);
  /** Somebody asked for it. A session that saves by itself says nothing. */
  private readonly asked = signal(false);
  /** Once when it happens and not with every letter after it. */
  protected readonly spoken = computed(() => {
    const session = this.session();
    const state = session?.state();
    if (session && (state === "failed" || state === "offline" || state === "conflict"))
      return savingText(session, this.saving());
    if (this.over()) {
      const excess = untracked(this.excess);
      return this.words().over(this.numbers(excess), excess);
    }
    return this.asked() && state === "saved" ? this.saving().saved : "";
  });
  protected readonly note = computed(() => {
    const words = this.words();
    const say = (tell: (text: string, count: number) => string, count: number) =>
      tell(this.numbers(count), count);
    const [count, limit] = [countWords(this.value()), this.maxLength()];
    const parts = [say(words.words, count), say(words.minutes, minutesToRead(count))];
    if (this.over()) parts.push(say(words.over, this.excess()));
    else if (limit !== undefined)
      parts.push(words.used(this.numbers(this.value().length), this.numbers(limit)));
    return parts.join(" · ");
  });
  /** Set while the preview rests between two drawings. */
  private resting?: ReturnType<typeof setTimeout>;
  /** The keyboard told about this Enter. The one of a phone often tells nothing. */
  private entered = false;
  /** This control is writing itself. */
  private putting = false;
  private asking = false;
  private gone = false;

  constructor() {
    super();
    let first = true;
    afterRenderEffect(() => {
      const value = this.value();
      const field = this.field().nativeElement;
      // Someone may have typed before the page was taken over.
      const early = first ? field.value : "";
      first = false;
      if (early) untracked(() => this.value.set(early));
      else if (field.value !== value) this.replace(field, value);
    });
    afterRenderEffect(() => {
      this.value();
      if (!this.previewShown() || this.resting !== undefined) return;
      const draw = () => {
        this.resting = undefined;
        this.drawn.set(this.value());
      };
      untracked(draw);
      this.resting = setTimeout(draw, PREVIEW_PAUSE);
    });
    afterRenderEffect((cleanup) => {
      if (!this.full()) return;
      const frame = this.frame().nativeElement;
      frame.showPopover();
      cleanup(restOthers(frame));
    });
    inject(DestroyRef).onDestroy(() => {
      this.gone = true;
      clearTimeout(this.resting);
    });
  }

  focus(options?: FocusOptions) {
    untracked(() => this.field().nativeElement.focus(options));
  }

  reset() {
    untracked(() => {
      this.restart();
      this.asked.set(false);
    });
  }

  protected override broken() {
    const limit = this.maxLength();
    if (this.required() && !this.value().trim()) return [{ kind: "required" }];
    return this.over() ? [{ kind: "maxLength", maxLength: limit }] : [];
  }

  protected typed(event: Event) {
    const field = this.field().nativeElement;
    this.asked.set(false);
    this.value.set(field.value);
    const { inputType } = event as InputEvent;
    const entered = this.entered;
    this.entered = false;
    if (entered || this.putting || !/^insert(?:LineBreak|Paragraph)$/.test(inputType ?? "")) return;
    // The new line stands already, so its sign follows.
    const at = field.selectionStart - 1;
    const change = continueLine(field.value.slice(0, at) + field.value.slice(at + 1), at);
    if (change) this.put({ ...change, to: change.to + 1 });
  }

  protected enter(event: Event) {
    const key = event as KeyboardEvent;
    if (composes(key)) return;
    const { shiftKey, ctrlKey, metaKey, altKey } = key;
    this.entered = true;
    const { value, selectionStart, selectionEnd } = this.field().nativeElement;
    if (shiftKey || ctrlKey || metaKey || altKey || selectionStart !== selectionEnd) return;
    const change = this.fixed() ? null : continueLine(value, selectionStart);
    if (!change) return;
    event.preventDefault();
    this.put(change);
  }

  protected paste(event: ClipboardEvent) {
    const pasted = event.clipboardData?.getData("text") ?? "";
    const { value, selectionStart, selectionEnd } = this.field().nativeElement;
    const change = this.fixed() ? null : pasteChange(value, selectionStart, selectionEnd, pasted);
    if (!change) return;
    event.preventDefault();
    this.put(change);
  }

  protected press(event: KeyboardEvent) {
    if (event.defaultPrevented || composes(event)) return;
    if (event.key === "Escape" && this.full()) {
      event.preventDefault();
      event.stopPropagation();
      this.fill(false);
      return;
    }
    const pressed = (keys: string | undefined) =>
      !!keys && shortcutPressed(event, keys, this.apple);
    const tool = this.tools().find((one) => pressed(TOOL_KEYS[one]));
    const save = !tool && this.session() && pressed("Mod+S");
    if (!tool && !save) return;
    // The browser would open its own search, or save the page.
    event.preventDefault();
    if (tool) this.use(tool);
    else this.save();
  }

  protected use(tool: JsyEditorTool) {
    if (this.fixed() || this.asking) return;
    const field = this.field().nativeElement;
    if (!field.checkVisibility()) {
      // Without room for both, the preview stands where the text was.
      this.previewShown.set(false);
      afterNextRender(() => this.use(tool), { injector: this.injector });
      return;
    }
    const { value, selectionStart: start, selectionEnd: end } = field;
    if (tool === "link" || tool === "picture") void this.insert(tool === "picture", start, end);
    else if (tool === "bold" || tool === "italic" || tool === "code")
      this.put(markWords(value, start, end, tool));
    else this.put(markLines(value, start, end, tool));
  }

  protected fill(full: boolean) {
    const field = this.field().nativeElement;
    const { scrollTop } = field;
    this.full.set(full);
    afterNextRender(
      () => {
        if (field.checkVisibility()) field.focus({ preventScroll: true });
        field.scrollTop = scrollTop;
      },
      { injector: this.injector },
    );
  }

  /** The preview shows the part that somebody reads in the text. */
  protected follow() {
    if (!this.previewShown()) return;
    const [text, view] = [this.field().nativeElement, this.view().nativeElement];
    const room = text.scrollHeight - text.clientHeight;
    if (room > 0)
      view.scrollTop = (text.scrollTop / room) * (view.scrollHeight - view.clientHeight);
  }

  protected save() {
    this.asked.set(true);
    void this.session()?.save();
  }

  protected leaving(event: FocusEvent) {
    const frame = this.frame().nativeElement;
    // A question of the editor, or another window in front, is no leaving.
    if (this.asking || frame.contains(event.relatedTarget as Node | null)) return;
    if (!frame.contains(this.page.activeElement)) this.leave();
  }

  private async insert(picture: boolean, start: number, end: number) {
    const field = this.field().nativeElement;
    const own = picture ? this.choosePicture() : null;
    this.asking = true;
    let target: JsyEditorTarget | null;
    try {
      target = await (own ? own() : this.ask(picture, field.value.slice(start, end)));
    } finally {
      this.asking = false;
    }
    if (this.gone) return;
    if (target) this.put(placeAddress(start, end, { ...target, picture }));
    else {
      field.focus({ preventScroll: true });
      field.setSelectionRange(start, end);
    }
  }

  private ask(picture: boolean, chosen: string) {
    return this.questions.next(() =>
      this.questions.open<JsyEditorTarget | null>(AddressQuestion, {
        picture,
        chosen,
        labels: this.words(),
      }),
    );
  }

  /** Write like a person, with the command of the browser, so Undo and Redo keep working. */
  private put({ from, to, words, start, end }: TextChange) {
    const field = this.field().nativeElement;
    const page = this.page as { execCommand?: Document["execCommand"] };
    field.focus();
    field.setSelectionRange(from, to);
    // Safari reports each line of these words as an Enter of its own.
    this.putting = true;
    const done = words
      ? page.execCommand?.("insertText", false, words)
      : from === to || page.execCommand?.("delete");
    this.putting = false;
    if (!done) {
      field.setRangeText(words, from, to);
      field.dispatchEvent(new Event("input", { bubbles: true }));
    }
    field.setSelectionRange(start, end);
  }

  /** Another text from outside. Whoever writes stays at the same place in it. */
  private replace(field: HTMLTextAreaElement, value: string) {
    const { selectionStart, selectionEnd, scrollTop } = field;
    const writing = this.page.activeElement === field;
    field.value = value;
    if (writing) field.setSelectionRange(selectionStart, selectionEnd);
    field.scrollTop = scrollTop;
  }
}
