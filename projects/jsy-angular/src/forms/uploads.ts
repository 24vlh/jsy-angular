import { closeIcon, fileIcon, filmIcon, imageIcon, uploadIcon } from "@24vlh/jsy-css/icons/core.js";
import {
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  input,
  LOCALE_ID,
  linkedSignal,
  output,
  signal,
  viewChild,
  viewChildren,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyIcon, type JsyIconData } from "../icon";
import { injectLabels, type JsyFileChooserLabels, type JsyUploadLabels } from "../labels";
import { Press } from "../press";
import { JsyFileChooser } from "./file-chooser";
import { fileSize } from "./file-state";
import type { JsyUploadQueue } from "./upload-queue";
import { duration, type JsyUpload, transferSpeed, uploadSummary } from "./upload-state";

const WORDS: JsyUploadLabels = {
  list: "Files on their way",
  all: "All files",
  count: (done, wanted) => (wanted ? `${done} of ${wanted} uploaded` : "Nothing uploaded"),
  left: (time) => `About ${time} left`,
  troubled: (files) => (files === 1 ? "1 file needs you" : `${files} files need you`),
  idle: "Nothing is on its way",
  cancelAll: "Cancel all",
  clear: "Clear the list",
  waiting: (size) => `Waiting · ${size}`,
  starting: "Starting",
  sending: (sent, size) => `${sent} of ${size}`,
  timeLeft: (time) => `${time} left`,
  done: (size) => `Uploaded · ${size}`,
  failed: (percent) =>
    percent ? `The connection broke at ${percent}%` : "It did not reach the server",
  cancelled: (percent) => (percent ? `Cancelled at ${percent}%` : "Cancelled"),
  tooLarge: (limit) => `Too large. Choose up to ${limit}`,
  wrongType: "This type does not fit",
  tooMany: (limit) => (limit === 1 ? "Only one file fits" : `Only ${limit} files fit`),
  empty: "This file is empty",
  again: "Try again",
  againAll: "Try failed files again",
  againName: (name) => `Try again: ${name}`,
  cancelName: (name) => `Cancel ${name}`,
  removeName: (name) => `Remove ${name}`,
  finished: (name) => `${name} is uploaded`,
  broken: (name) => `${name} was not uploaded`,
  complete: "No more files on their way",
};

/** The picture of a file on this device. The browser forgets it as soon as it is drawn. */
@Directive({ selector: "img[jsyLocalPicture]", host: { alt: "", "(error)": "missing.emit()" } })
class LocalPicture {
  readonly file = input.required<File>({ alias: "jsyLocalPicture" });
  readonly missing = output<void>();

  constructor() {
    const picture = inject<ElementRef<HTMLImageElement>>(ElementRef).nativeElement;
    let address = "";
    const release = () => URL.revokeObjectURL(address);
    afterNextRender(() => {
      address = URL.createObjectURL(this.file());
      picture.addEventListener("load", release, { once: true });
      picture.src = address;
    });
    inject(DestroyRef).onDestroy(() => {
      if (address) release();
    });
  }
}

@Component({
  selector: "li[jsyUploadRow]",
  imports: [JsyButton, JsyIcon, LocalPicture],
  host: { class: "jsy-upload", "[attr.data-jsy-state]": "item().state" },
  template: `
    <span class="jsy-upload__preview">
      @if (picture()) { <img [jsyLocalPicture]="item().file" (missing)="failed.set(true)"> }
      @else { <svg [jsyIcon]="sign()"></svg> }
    </span>
    <div class="jsy-upload__text">
      <bdi class="jsy-upload__name">{{ item().file.name }}</bdi>
      @if (item().state === "sending") {
        <progress class="jsy-progress" max="100" [value]="percent()" [attr.aria-label]="item().file.name"></progress>
      }
      <span class="jsy-upload__detail">
        @if (tone(); as name) {
          <span class="jsy-status" [class.jsy-status--waiting]="name === 'waiting'" [class.jsy-status--positive]="name === 'positive'"
            [class.jsy-status--negative]="name === 'negative'" [class.jsy-status--none]="name === 'none'">{{ detail() }}</span>
        } @else { {{ detail() }} }
      </span>
    </div>
    <div class="jsy-upload__actions">
      @if (item().state === "failed" || item().state === "cancelled") {
        <button #again jsyButton type="button" [attr.aria-label]="words().againName(item().file.name)"
          (click)="retryRequested.emit()">{{ words().again }}</button>
      }
      <button #drop jsyButton type="button" variant="quiet" class="jsy-button--icon" (click)="dropped.emit()"
        [attr.aria-label]="open() ? words().cancelName(item().file.name) : words().removeName(item().file.name)">
        <svg [jsyIcon]="close"></svg>
      </button>
    </div>
  `,
})
class UploadRow {
  readonly item = input.required<JsyUpload>({ alias: "jsyUploadRow" });
  readonly queue = input.required<JsyUploadQueue>();
  readonly words = input.required<JsyUploadLabels>();
  readonly retryRequested = output<void>();
  readonly dropped = output<void>();

  protected readonly close: JsyIconData = closeIcon;
  protected readonly failed = signal(false);
  private readonly locale = inject(LOCALE_ID);
  private readonly type = computed(() => this.item().file.type);
  protected readonly picture = computed(
    () => this.type().startsWith("image/") && this.item().state !== "refused" && !this.failed(),
  );
  protected readonly sign = computed<JsyIconData>(() => {
    if (this.type().startsWith("image/")) return imageIcon;
    return this.type().startsWith("video/") ? filmIcon : fileIcon;
  });
  protected readonly open = computed(() => ["waiting", "sending"].includes(this.item().state));
  protected readonly percent = computed(() => {
    const { file, sent } = this.item();
    return file.size ? Math.floor((100 * sent) / file.size) : 0;
  });
  protected readonly tone = computed(() => {
    const tones = {
      waiting: "waiting",
      sending: null,
      done: "positive",
      failed: "negative",
      refused: "negative",
      cancelled: "none",
    } as const;
    return tones[this.item().state];
  });
  protected readonly detail = computed(() => {
    const item = this.item();
    const words = this.words();
    const size = fileSize(item.file.size, this.locale);
    switch (item.state) {
      case "waiting":
        return words.waiting(size);
      case "sending":
        return this.travel(item, size);
      case "done":
        return words.done(size);
      case "failed":
        return item.reason ?? words.failed(this.percent());
      case "cancelled":
        return words.cancelled(this.percent());
      default:
        return this.refusal(item);
    }
  });
  private readonly again = viewChild<ElementRef<HTMLElement>>("again");
  private readonly drop = viewChild.required<ElementRef<HTMLElement>>("drop");

  focusAgain() {
    (this.again() ?? this.drop()).nativeElement.focus();
  }

  focusDrop() {
    this.drop().nativeElement.focus();
  }

  private travel({ file, sent, speed }: JsyUpload, size: string) {
    const words = this.words();
    if (!sent) return words.starting;
    const parts = [words.sending(fileSize(sent, this.locale), size)];
    if (speed && speed > 1) {
      parts.push(transferSpeed(speed, this.locale));
      parts.push(words.timeLeft(duration((file.size - sent) / speed, this.locale)));
    }
    return parts.join(" · ");
  }

  private refusal({ issue, reason }: JsyUpload) {
    const words = this.words();
    const { maxSize, maxFiles } = this.queue().rules;
    if (issue === "size") return words.tooLarge(fileSize(maxSize ?? 0, this.locale));
    if (issue === "count") return words.tooMany(maxFiles ?? 1);
    if (issue === "empty") return words.empty;
    return issue === "type" ? words.wrongType : (reason ?? "");
  }
}

/** Choose or drop files and follow each one until it has arrived. */
@Component({
  selector: "jsy-uploads",
  imports: [JsyButton, JsyFileChooser, JsyIcon, UploadRow],
  host: { class: "jsy-stack" },
  template: `
    <jsy-file-chooser multiple [label]="label()" [hint]="hint()" [accept]="queue().rules.accept ?? null" [disabled]="disabled()"
      [labels]="fileLabels()" [value]="picked()" (valueChange)="take($event)">
      <!-- Your own picture or words can stand here. -->
      <ng-content><svg size="large" [jsyIcon]="symbol"></svg></ng-content>
    </jsy-file-chooser>
    @if (queue().items().length) {
      <section #whole class="jsy-stack jsy-stack--tight" tabindex="-1" [attr.aria-label]="words().list">
        <div class="jsy-upload-summary">
          <div class="jsy-upload-summary__text">
            <strong>{{ words().count(summary().done, summary().wanted) }}</strong>
            <small>{{ rest() }}</small>
          </div>
          @if (summary().failed > 1 && !travelling()) {
            <button jsyButton type="button" (click)="againAll()">{{ words().againAll }}</button>
          }
          <button jsyButton type="button" (click)="all()">{{ summary().open ? words().cancelAll : words().clear }}</button>
          @if (travelling()) {
            <progress class="jsy-progress" max="100" [value]="summary().percent" [attr.aria-label]="words().all"></progress>
          }
        </div>
        <ul class="jsy-upload-list">
          @for (item of queue().items(); track item.id) {
            <li [jsyUploadRow]="item" [queue]="queue()" [words]="words()" (retryRequested)="again(item.id)" (dropped)="drop(item)"></li>
          }
        </ul>
      </section>
    }
    <output class="jsy-sr-only">{{ spoken() }}</output>
  `,
})
export class JsyUploads {
  protected readonly symbol: JsyIconData = uploadIcon;
  /** Names the field, such as "Add to the library". */
  readonly label = input.required<string>();
  /** From uploadQueue(). */
  // biome-ignore lint/suspicious/noExplicitAny: The list does not look at what "send" returned.
  readonly queue = input.required<JsyUploadQueue<any>>();
  /** Such as "Up to 200 MB each." */
  readonly hint = input<string | null>(null);
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly labels = input<Partial<JsyUploadLabels>>({});
  readonly fileLabels = input<Partial<JsyFileChooserLabels>>({});

  protected readonly words = injectLabels("uploads", WORDS, this.labels);
  private readonly locale = inject(LOCALE_ID);
  /** The chooser gives its files away at once, so its own list stays empty. */
  protected readonly picked = signal<readonly File[]>([]);
  protected readonly summary = computed(() => uploadSummary(this.queue().items()));
  /** The bar and the button for another try come and go with this, so it waits for a press. */
  protected readonly travelling = inject(Press).steady(() => this.summary().open > 0);
  protected readonly rest = computed(() => {
    const { open, seconds, troubled } = this.summary();
    const words = this.words();
    if (open) return seconds === null ? "" : words.left(duration(seconds, this.locale));
    return troubled ? words.troubled(troubled) : words.idle;
  });
  /** A file that arrived or failed is news. A percent is not. */
  protected readonly spoken = linkedSignal<readonly JsyUpload[], string>({
    source: () => this.queue().items(),
    computation: (items, previous) => {
      if (!previous) return "";
      const before = new Map(previous.source.map((item) => [item.id, item.state]));
      const words = this.words();
      const news = items.flatMap(({ id, state, file }) => {
        if (before.get(id) === state) return [];
        if (state === "done") return [words.finished(file.name)];
        return state === "failed" || state === "refused" ? [words.broken(file.name)] : [];
      });
      if (!news.length) return previous.value;
      const open = items.some(({ state }) => state === "waiting" || state === "sending");
      return [...news, ...(open ? [] : [words.complete])].join(". ");
    },
  });
  private readonly rows = viewChildren(UploadRow);
  private readonly chooser = viewChild.required(JsyFileChooser);
  private readonly whole = viewChild<ElementRef<HTMLElement>>("whole");
  private next: (() => void) | null = null;

  constructor() {
    afterRenderEffect(() => {
      this.rows();
      this.queue().items();
      this.next?.();
      this.next = null;
    });
  }

  protected take(files: readonly File[]) {
    if (!files.length) return;
    this.queue().add(files);
    this.picked.set([]);
  }

  protected again(id: number) {
    this.next = () => this.row(id)?.focusDrop();
    this.queue().retry(id);
  }

  protected againAll() {
    // The button goes. The next one cancels everything, so the focus must not land there.
    this.whole()?.nativeElement.focus({ preventScroll: true });
    this.queue().retryAll();
  }

  protected drop({ id, state }: JsyUpload) {
    if (state === "waiting" || state === "sending") {
      this.next = () => this.row(id)?.focusAgain();
      this.queue().cancel(id);
      return;
    }
    const place = this.rows().findIndex((row) => row.item().id === id);
    this.next = () => {
      const row = this.rows()[Math.min(place, this.rows().length - 1)];
      if (row) row.focusDrop();
      else this.chooser().focus();
    };
    this.queue().remove(id);
  }

  protected all() {
    if (this.summary().open) return this.queue().cancelAll();
    this.next = () => this.chooser().focus();
    this.queue().clear();
  }

  private row(id: number) {
    return this.rows().find((row) => row.item().id === id);
  }
}
