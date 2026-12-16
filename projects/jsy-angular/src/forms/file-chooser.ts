import {
  afterRenderEffect,
  booleanAttribute,
  Component,
  type ElementRef,
  input,
  linkedSignal,
  output,
  viewChild,
  viewChildren,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyField, JsyFieldControl } from "./field";

/** The host keeps the corresponding File objects and supplies display metadata. */
export interface JsyFileItem {
  readonly id: string;
  readonly name: string;
  readonly sizeLabel: string;
  readonly issue?: string | null;
}

@Component({
  selector: "jsy-file-chooser",
  imports: [JsyButton, JsyField, JsyFieldControl],
  host: { class: "jsy-stack" },
  template: `
    <jsy-field [controlId]="controlId()" [label]="label()" [hint]="hint()" [error]="error()">
      <label class="jsy-file-drop" ngProjectAs="[jsyFieldControl]"
        [attr.data-dragging]="dragging() ? '' : null"
        (dragenter)="over($event)" (dragover)="over($event)" (dragleave)="leave($event)"
        (drop)="drop($event)" (dragend)="dragging.set(false)">
        <ng-content/>
        <strong>{{ actionLabel() }}</strong>
        <input #picker jsyFieldControl type="file" [multiple]="multiple()" [disabled]="disabled()"
          [attr.accept]="accept()" [aria-describedby]="controlId() + '-status'"
          (change)="choose()" (cancel)="cancel()">
      </label>
    </jsy-field>
    <div>
      <span role="status" [id]="controlId() + '-status'">{{ status() }}</span>
      @if (files().length) {
        <ul class="jsy-file-list" [attr.aria-label]="label()">
          @for (item of files(); track item.id; let i = $index) {
            <li class="jsy-file-list__item">
              <div class="jsy-file-list__details">
                <bdi>{{ item.name }}</bdi>
                <span class="jsy-file-list__size">{{ item.sizeLabel }}</span>
                @if (item.issue) {
                  <span class="jsy-file-list__error" [id]="controlId() + '-issue-' + i">{{ item.issue }}</span>
                }
              </div>
              <button #remove jsyButton type="button" variant="quiet" [disabled]="disabled()"
                [attr.aria-label]="removeLabel() + ' ' + item.name + ' (' + (i + 1) + ')'"
                [attr.aria-describedby]="item.issue ? controlId() + '-issue-' + i : null"
                (click)="requestRemoval(item.id, i, remove)">{{ removeLabel() }}</button>
            </li>
          }
        </ul>
      }
    </div>
  `,
})
export class JsyFileChooser {
  readonly controlId = input.required<string>();
  readonly label = input.required<string>();
  readonly actionLabel = input.required<string>();
  readonly removeLabel = input.required<string>();
  readonly accept = input<string | null>(null);
  readonly multiple = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly status = input.required<string>();
  readonly files = input.required<readonly JsyFileItem[]>();
  readonly filesProposed = output<readonly File[]>();
  readonly removeRequested = output<string>();
  readonly cancelled = output<void>();

  protected readonly dragging = linkedSignal(() => {
    this.disabled();
    return false;
  });
  private readonly picker = viewChild.required<ElementRef<HTMLInputElement>>("picker");
  private readonly buttons = viewChildren<ElementRef<HTMLButtonElement>>("remove");
  private removal?: { id: string; index: number };

  constructor() {
    // Restore focus only after the host accepts removal of the focused row.
    afterRenderEffect(() => {
      const files = this.files();
      const buttons = this.buttons();
      const target = this.removal;
      if (!target || files.some((item) => item.id === target.id)) return;
      this.removal = undefined;
      const picker = this.picker().nativeElement;
      const doc = picker.ownerDocument;
      if (doc.activeElement !== doc.body) return;
      (
        buttons[target.index]?.nativeElement ??
        buttons[target.index - 1]?.nativeElement ??
        picker
      ).focus();
    });
  }

  focus() {
    this.picker().nativeElement.focus();
  }

  protected requestRemoval(id: string, index: number, button: HTMLButtonElement) {
    if (this.disabled()) return;
    this.removal = button.ownerDocument.activeElement === button ? { id, index } : undefined;
    this.removeRequested.emit(id);
  }

  private available() {
    return !this.disabled() && !this.picker().nativeElement.matches(":disabled");
  }

  protected choose() {
    const picker = this.picker().nativeElement;
    const files = Array.from(picker.files ?? []);
    // Accepted files belong to the host. A fresh picker can propose the same file again.
    picker.value = "";
    this.dragging.set(false);
    if (!this.available()) return;
    if (files.length) this.filesProposed.emit(files);
    else this.cancelled.emit();
  }

  protected cancel() {
    this.dragging.set(false);
    if (this.available()) this.cancelled.emit();
  }

  protected over(event: DragEvent) {
    event.preventDefault();
    const transfer = event.dataTransfer;
    const accepts = this.available() && !!transfer?.types.includes("Files");
    if (transfer) transfer.dropEffect = accepts ? "copy" : "none";
    this.dragging.set(accepts);
  }

  protected leave(event: DragEvent) {
    const label = event.currentTarget as HTMLLabelElement;
    if (event.relatedTarget instanceof Node && label.contains(event.relatedTarget)) return;
    this.dragging.set(false);
  }

  protected drop(event: DragEvent) {
    event.preventDefault();
    this.dragging.set(false);
    if (!this.available()) return;
    const files = Array.from(event.dataTransfer?.files ?? []);
    // Let the host explain an invalid batch instead of silently taking its first file.
    if (files.length) this.filesProposed.emit(files);
  }
}
