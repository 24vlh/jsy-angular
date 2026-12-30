import {
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  type ElementRef,
  inject,
  input,
  LOCALE_ID,
  linkedSignal,
  model,
  output,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from "@angular/core";
import { JsyButton } from "../button";
import { injectLabels, type JsyFileChooserLabels } from "../labels";
import { usableRows } from "../rows";
import { JsyField, JsyFieldControl } from "./field";
import { fileIssue, fileSize, type JsyFileIssue, type JsyStoredFile } from "./file-state";
import { JsyValueControl, optionalNumber } from "./value-control";

/** Choose files or drop them. The value holds every file, also one that breaks a rule. */
@Component({
  selector: "jsy-file-chooser",
  imports: [JsyButton, JsyField, JsyFieldControl],
  host: { class: "jsy-stack" },
  template: `
    <jsy-field [controlId]="controlId()" [label]="label()" [hint]="hint()" [warning]="warning()"
      [error]="error()" [errors]="failing()" [touched]="true" [optional]="optional()">
      <label class="jsy-drop-area" ngProjectAs="[jsyFieldControl]"
        [attr.data-dragging]="dragging() ? '' : null"
        (dragenter)="over($event)" (dragover)="over($event)" (dragleave)="leaveArea($event)" (drop)="drop($event)">
        <ng-content/>
        <strong>{{ words().choose }}</strong>
        <span>{{ words().drop }}</span>
        <input #picker jsyFieldControl type="file" [multiple]="multiple()" [disabled]="disabled() || readonly()"
          [required]="required() && empty()"
          [attr.accept]="accept()" [aria-describedby]="controlId() + '-status'" (change)="pick()"
          (cancel)="cancelled.emit()" (blur)="leave()">
      </label>
    </jsy-field>
    <div class="jsy-stack jsy-stack--tight">
      <div class="jsy-cluster" role="status" [id]="controlId() + '-status'">
        <span>{{ status() }}</span>
        @if (refused(); as text) { <span class="jsy-status jsy-status--warning">{{ text }}</span> }
      </div>
      @if (before().length || rows().length) {
        <ul class="jsy-file-list" [attr.aria-label]="label()">
          @for (file of before(); track file.id; let i = $index) {
            <li class="jsy-file-list__item">
              <div class="jsy-file-list__details">
                @if (file.href; as href) {
                  <a class="jsy-link" [href]="href"><bdi>{{ file.name }}</bdi></a>
                } @else {
                  <bdi>{{ file.name }}</bdi>
                }
                <span class="jsy-file-list__size">{{ file.note }}</span>
              </div>
              <button #remove jsyButton type="button" variant="quiet" [disabled]="disabled() || readonly()"
                (click)="askRemoval(file, i, $event)">{{ words().remove(file.name) }}</button>
            </li>
          }
          @for (row of rows(); track row.file; let i = $index) {
            <li class="jsy-file-list__item">
              <div class="jsy-file-list__details">
                <bdi>{{ row.file.name }}</bdi>
                <span class="jsy-file-list__size">{{ row.size }}</span>
                @if (row.issue) {
                  <span class="jsy-file-list__error" [id]="controlId() + '-issue-' + i">{{ row.issue }}</span>
                }
              </div>
              <button #remove jsyButton type="button" variant="quiet" [disabled]="disabled() || readonly()"
                [attr.aria-describedby]="row.issue ? controlId() + '-issue-' + i : null"
                (click)="removeAt(i, $event)">{{ words().remove(row.file.name) }}</button>
            </li>
          }
        </ul>
      }
    </div>
  `,
})
export class JsyFileChooser extends JsyValueControl {
  readonly value = model<readonly File[]>([]);
  /**
   * Files that the record already has. They stand first in the list and count for the limits.
   * Without "multiple" a new file stands in the place of the stored one.
   */
  readonly stored = input<readonly JsyStoredFile[]>([]);
  readonly accept = input<string | null>(null);
  readonly multiple = input(false, { transform: booleanAttribute });
  /** Largest size of one file in bytes. */
  readonly maxSize = input<number | undefined, unknown>(undefined, { transform: optionalNumber });
  readonly maxFiles = input<number | undefined, unknown>(undefined, { transform: optionalNumber });
  /** Another rule of the application. Return the reason why a file does not fit. */
  readonly check = input<(file: File) => string | null>(() => null);
  readonly labels = input<Partial<JsyFileChooserLabels>>({});
  readonly cancelled = output<void>();
  /** A stored file should go. Its row stays until the application takes it out of "stored". */
  readonly removeRequested = output<JsyStoredFile>();

  private readonly locale = inject(LOCALE_ID);
  protected readonly words = injectLabels(
    "fileChooser",
    {
      choose: "Choose files",
      drop: "or drop them here",
      remove: (name) => `Remove ${name}`,
      count: (files, size) => {
        const number = files === 1 ? "1 file" : `${files} files`;
        return size ? `${number}, ${size}` : number;
      },
      stored: "Stored",
      refused: (name, reason) => `${name} stays out: ${reason}`,
      tooLarge: (limit) => `Larger than ${limit}`,
      wrongType: "This type does not fit",
      tooMany: (limit) => (limit === 1 ? "Only one file fits" : `Only ${limit} files fit`),
    },
    this.labels,
  );
  protected readonly dragging = signal(false);
  /** A reactive form resets every control to null. */
  protected readonly files = computed(() => this.value() ?? []);
  private readonly kept = computed(() =>
    usableRows("file chooser", this.stored(), ({ name }) => !!name?.trim()),
  );
  /** The stored files in the list. A new file takes the place of the only one. */
  protected readonly before = computed(() => {
    const files = this.multiple() || !this.files().length ? this.kept() : [];
    return files.map((file) => {
      const size = file.size == null ? null : fileSize(file.size, this.locale);
      return { ...file, note: [size, this.words().stored].filter(Boolean).join(" · ") };
    });
  });
  protected readonly empty = computed(() => !this.files().length && !this.kept().length);
  protected readonly rows = computed(() =>
    this.files().map((file, index) => ({
      file,
      size: fileSize(file.size, this.locale),
      issue: this.issue(file, index),
    })),
  );
  override readonly accepted = computed(
    () => !this.broken().length && this.rows().every((row) => !row.issue),
  );
  protected readonly status = computed(() => {
    const sizes = [...this.before(), ...this.files()].map(({ size }) => size);
    // A sum without one of them would be wrong.
    const known = sizes.filter((size) => size != null);
    const total = known.reduce((sum, size) => sum + size, 0);
    const size = known.length === sizes.length ? fileSize(total, this.locale) : null;
    return sizes.length ? this.words().count(sizes.length, size) : "";
  });
  /** The new file that did not fit. The next change of the files takes the line away. */
  protected readonly refused = linkedSignal<unknown, string | null>({
    source: () => [this.value(), this.stored()],
    computation: () => null,
  });
  private readonly picker = viewChild.required<ElementRef<HTMLInputElement>>("picker");
  private readonly buttons = viewChildren<ElementRef<HTMLButtonElement>>("remove");
  private removed: { readonly button: EventTarget | null; readonly index: number } | null = null;

  constructor() {
    super();
    // The native field is empty again after each choice, so the form gets the files here.
    afterRenderEffect((cleanup) => {
      const name = this.name();
      const form = this.picker().nativeElement.form;
      if (!name || !form) return;
      const send = (event: FormDataEvent) => {
        if (!this.disabled()) for (const file of this.files()) event.formData.append(name, file);
      };
      form.addEventListener("formdata", send);
      cleanup(() => form.removeEventListener("formdata", send));
    });
    // A form with a file that breaks a rule is not valid, like one with an empty required field.
    afterRenderEffect(() => {
      const issue = this.rows().find((row) => row.issue)?.issue ?? "";
      this.picker().nativeElement.setCustomValidity(issue);
    });
    // The button of the removed row is gone. Continue with the next one.
    afterRenderEffect(() => {
      const buttons = this.buttons();
      const removed = this.removed;
      // A stored file goes when the application says so, and that can take a while.
      if (!removed || buttons.some(({ nativeElement }) => nativeElement === removed.button)) return;
      this.removed = null;
      const field = this.picker();
      const page = field.nativeElement.ownerDocument;
      if (page.activeElement && page.activeElement !== page.body) return;
      (buttons[Math.min(removed.index, buttons.length - 1)] ?? field).nativeElement.focus();
    });
  }

  focus(options?: FocusOptions) {
    untracked(() => this.picker().nativeElement.focus(options));
  }

  protected override broken() {
    return this.required() && this.empty() ? [{ kind: "required" }] : [];
  }

  private issue(file: File, index: number) {
    const words: Record<JsyFileIssue, () => string> = {
      type: () => this.words().wrongType,
      size: () => this.words().tooLarge(fileSize(this.maxSize() ?? 0, this.locale)),
      count: () => this.words().tooMany(this.limit() ?? 1),
    };
    const rules = { accept: this.accept(), maxSize: this.maxSize(), maxFiles: this.limit() };
    const kind = fileIssue(file, index + (this.multiple() ? this.kept().length : 0), rules);
    return kind ? words[kind]() : this.check()(file);
  }

  private limit() {
    return this.multiple() ? this.maxFiles() : 1;
  }

  private add(files: readonly File[]) {
    if (!files.length || this.disabled() || this.readonly()) return;
    if (this.multiple()) return this.value.set([...this.files(), ...files]);
    // One file takes the place of the last one, unless only the last one fits.
    const good = !this.empty() && this.rows().every((row) => !row.issue);
    const wrong = files.map((file, index) => ({ file, reason: this.issue(file, index) }));
    const first = wrong.find(({ reason }) => reason);
    if (good && first?.reason)
      this.refused.set(this.words().refused(first.file.name, first.reason));
    else this.value.set(files);
  }

  protected removeAt(index: number, { currentTarget: button }: Event) {
    this.removed = { button, index: this.before().length + index };
    this.value.set(this.files().filter((_, i) => i !== index));
  }

  protected askRemoval({ id }: JsyStoredFile, index: number, { currentTarget: button }: Event) {
    const file = this.kept().find((row) => row.id === id);
    if (!file) return;
    this.removed = { button, index };
    this.removeRequested.emit(file);
  }

  protected pick() {
    const picker = this.picker().nativeElement;
    const files = Array.from(picker.files ?? []);
    // An empty picker can offer the same file again.
    picker.value = "";
    this.add(files);
  }

  protected over(event: DragEvent) {
    event.preventDefault();
    const transfer = event.dataTransfer;
    const fits = !this.disabled() && !this.readonly() && !!transfer?.types.includes("Files");
    if (transfer) transfer.dropEffect = fits ? "copy" : "none";
    this.dragging.set(fits);
  }

  protected leaveArea(event: DragEvent) {
    const area = event.currentTarget as HTMLElement;
    if (!(event.relatedTarget instanceof Node && area.contains(event.relatedTarget)))
      this.dragging.set(false);
  }

  protected drop(event: DragEvent) {
    event.preventDefault();
    this.dragging.set(false);
    this.add(Array.from(event.dataTransfer?.files ?? []));
  }
}
