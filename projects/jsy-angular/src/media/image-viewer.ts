import core from "@24vlh/jsy-css/icons/core.json" with { type: "json" };
import {
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  linkedSignal,
  model,
  output,
  signal,
  viewChild,
  type WritableSignal,
} from "@angular/core";
import { JsyButton } from "../button";
import { type JsyCloseReason, JsyDialog } from "../dialog";
import { JsyIcon, type JsyIconData } from "../icon";
import {
  imageIndex,
  imageOffset,
  imageSwipe,
  type JsyImageItem,
  type JsyImageLabels,
} from "./image-state";

type ImageState = "loading" | "ready" | "failed";

interface Request {
  readonly token: symbol;
  readonly id: string;
  readonly src: string;
  readonly attempt: number;
}

interface Gesture {
  readonly pointer: number;
  readonly x: number;
  readonly y: number;
  readonly left: number;
  readonly top: number;
  readonly pan: boolean;
  readonly stage: HTMLElement;
  readonly request: Request;
}

@Component({
  selector: "jsy-image-viewer",
  imports: [JsyIcon, JsyButton, JsyDialog],
  template: `
    <ng-content/>
    @let words = labels();
    @let item = current();
    <dialog #panel jsyDialog #modal="jsyDialog" class="jsy-viewer jsy-dialog--scroll"
      [titleId]="titleId()" [opened]="!!item" [initialFocus]="dismiss" [returnTarget]="returnTarget()"
      (closeRequested)="dismissViewer($event)" (keydown)="navigate($event)">
      <span class="jsy-sr-only" [id]="titleId()">{{words.title}}</span>
      <div class="jsy-viewer__controls">
        @if (items().length > 1) {
          <button jsyButton class="jsy-button--icon" type="button" [attr.aria-label]="words.previous"
            [attr.aria-disabled]="index() <= 0" (click)="show(index() - 1)">
            <svg class="jsy-viewer__arrow" [jsyIcon]="arrowLeftIcon" context="website"></svg>
          </button>
          <button jsyButton class="jsy-button--icon" type="button" [attr.aria-label]="words.next"
            [attr.aria-disabled]="index() >= items().length - 1" (click)="show(index() + 1)">
            <svg class="jsy-viewer__arrow" [jsyIcon]="arrowRightIcon" context="website"></svg>
          </button>
        }
        <output class="jsy-viewer__position" aria-atomic="true" dir="auto">
          @if (item) { {{words.position(index()+1,items().length)}}<span class="jsy-sr-only">, {{item.title}}</span> }
        </output>
        @if (zoomAllowed()) {
          <button jsyButton class="jsy-button--icon" type="button" [attr.aria-label]="zoomName()"
            [title]="zoomName()" [attr.aria-disabled]="state() !== 'ready'" (click)="zoom()">
            <svg [jsyIcon]="detail() ? zoomOutIcon : zoomInIcon" context="website"></svg>
          </button>
        }
        <button #dismiss jsyButton class="jsy-button--icon" type="button" [attr.aria-label]="words.close"
          [title]="words.close" (click)="modal.requestClose()">
          <svg [jsyIcon]="closeIcon" context="website"></svg>
        </button>
      </div>
      <figure class="jsy-figure jsy-dialog__body">
        <section #stage class="jsy-viewer__stage" [class.jsy-viewer__stage--detail]="detail()"
          [attr.aria-label]="words.detail" [attr.aria-busy]="item && state() === 'loading' ? 'true' : null"
          [tabIndex]="detail() ? 0 : -1" (pointerdown)="start($event)" (pointermove)="drag($event)"
          (pointerup)="finish($event)" (pointercancel)="release($event)" (lostpointercapture)="release($event)">
          @if (item) {
            @if (state() === 'failed') {
              <p role="status">{{words.unavailable}} {{item.alt}}</p>
              <button type="button" jsyButton (click)="retry()">{{words.retry}}</button>
            } @else if (request(); as source) {
              @if (state() === 'loading') { <p role="status">{{words.loading}}</p> }
              @for (attempt of [source]; track attempt.token) {
                <img [src]="attempt.src" alt="{{item.alt}}" draggable="false"
                  (load)="settle(attempt.token,'ready')" (error)="settle(attempt.token,'failed')"/>
              }
            }
          }
        </section>
        @if (item) {
          <figcaption class="jsy-figure__caption jsy-viewer__caption">
            <strong>{{item.title}}</strong>
            @if (item.caption) { <span>{{item.caption}}</span> }
            @if (item.credit) { <span class="jsy-figure__credit">{{item.credit}}</span> }
          </figcaption>
        }
      </figure>
    </dialog>
  `,
})
export class JsyImageViewer {
  protected readonly arrowLeftIcon: JsyIconData = core.arrowLeft;
  protected readonly arrowRightIcon: JsyIconData = core.arrowRight;
  protected readonly closeIcon: JsyIconData = core.close;
  protected readonly zoomInIcon: JsyIconData = core.zoomIn;
  protected readonly zoomOutIcon: JsyIconData = core.zoomOut;
  readonly items = input.required<readonly JsyImageItem[]>();
  readonly labels = input.required<JsyImageLabels>();
  readonly titleId = input.required<string>();
  readonly activeId = model<string | null>(null);
  readonly zoomAllowed = input(true);
  readonly returnTarget = input<HTMLElement | null>(null);
  readonly openRequested = output<string>();
  readonly currentChanged = output<string>();
  readonly closeRequested = output<JsyCloseReason>();
  readonly retryRequested = output<string>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>("panel");
  private readonly close = viewChild.required<ElementRef<HTMLButtonElement>>("dismiss");
  private readonly stage = viewChild.required<ElementRef<HTMLElement>>("stage");
  private readonly indices = computed(() => imageIndex(this.items()));
  protected readonly index = computed(() => this.indices().get(this.activeId() ?? "") ?? -1);
  protected readonly current = computed<JsyImageItem | null>(
    () => this.items()[this.index()] ?? null,
  );
  private readonly attempt = signal(0);

  // The actual image and its listeners belong to one attempt. Reordering or
  // editing a caption keeps it mounted. Returning to a previous source does not.
  protected readonly request = computed<Request | null>(
    () => {
      const item = this.current();
      return item
        ? { id: item.id, src: item.src, attempt: this.attempt(), token: Symbol("image load") }
        : null;
    },
    { equal: (a, b) => a?.id === b?.id && a?.src === b?.src && a?.attempt === b?.attempt },
  );
  protected readonly state: WritableSignal<ImageState> = linkedSignal<ImageState>(() => {
    this.request();
    return "loading";
  });
  protected readonly detail = linkedSignal(() => {
    this.request();
    this.zoomAllowed();
    return false;
  });
  protected readonly zoomName = computed(() =>
    this.detail() ? this.labels().fit : this.labels().detail,
  );
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private gesture: Gesture | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.release());
    afterRenderEffect(() => {
      if (this.activeId() !== null && !this.current()) this.activeId.set(null);
    });
    afterRenderEffect(() => {
      const request = this.request();
      const stage = this.stage().nativeElement;
      const detail = this.detail();
      this.release();
      if (!request) return;
      if (!detail) {
        stage.scrollTo(0, 0);
        if (stage.contains(stage.ownerDocument.activeElement)) this.close().nativeElement.focus();
        return;
      }
      const thumb = Array.from(
        this.host.querySelectorAll<HTMLImageElement>("img[data-jsy-image]"),
      ).find((el) => el.dataset.jsyImage === request.id);
      const [x, y] = thumb ? getComputedStyle(thumb).objectPosition.split(" ") : [];
      stage.scrollLeft = imageOffset(
        stage.scrollWidth,
        stage.clientWidth,
        x ?? "",
        stage.matches(":dir(rtl)"),
      );
      stage.scrollTop = imageOffset(stage.scrollHeight, stage.clientHeight, y ?? "");
      stage.focus({ preventScroll: true });
    });
  }

  image(id: string): JsyImageItem | undefined {
    return this.items()[this.indices().get(id) ?? -1];
  }

  /** Preserve link behaviour for modified clicks and browsers without modal dialogs. */
  open(event: MouseEvent, id: string) {
    if (
      event.defaultPrevented ||
      event.button ||
      event.altKey ||
      event.shiftKey ||
      event.ctrlKey ||
      event.metaKey
    )
      return;
    const dialog = this.dialog().nativeElement;
    const link = event.currentTarget;
    if (
      !(link instanceof HTMLAnchorElement) ||
      !this.image(id) ||
      !dialog.isConnected ||
      !dialog.showModal
    )
      return;
    event.preventDefault();
    link.focus({ preventScroll: true });
    this.activeId.set(id);
    this.openRequested.emit(id);
  }

  protected dismissViewer(reason: JsyCloseReason) {
    this.activeId.set(null);
    this.closeRequested.emit(reason);
  }

  protected show(index: number) {
    const item = this.items()[index];
    if (!item || item.id === this.activeId()) return;
    this.activeId.set(item.id);
    this.currentChanged.emit(item.id);
  }

  protected settle(token: symbol, state: "ready" | "failed") {
    if (this.request()?.token === token && this.state() === "loading") this.state.set(state);
  }

  protected retry() {
    const item = this.current();
    if (!item || this.state() !== "failed") return;
    this.close().nativeElement.focus();
    this.attempt.update((i) => i + 1);
    this.retryRequested.emit(item.id);
  }

  protected zoom() {
    if (this.zoomAllowed() && this.state() === "ready") this.detail.update((value) => !value);
  }

  protected navigate(event: KeyboardEvent) {
    if (
      this.detail() ||
      event.defaultPrevented ||
      event.altKey ||
      event.shiftKey ||
      event.ctrlKey ||
      event.metaKey
    )
      return;
    const right = this.dialog().nativeElement.matches(":dir(rtl)") ? -1 : 1;
    switch (event.key) {
      case "ArrowLeft":
        this.show(this.index() - right);
        break;
      case "ArrowRight":
        this.show(this.index() + right);
        break;
      case "Home":
        this.show(0);
        break;
      case "End":
        this.show(this.items().length - 1);
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  protected start(event: PointerEvent) {
    this.release();
    const stage = this.stage().nativeElement;
    const request = this.request();
    const pan = this.detail();
    if (
      !request ||
      this.state() !== "ready" ||
      !event.isPrimary ||
      event.button ||
      (pan ? event.pointerType === "touch" : event.pointerType !== "touch")
    )
      return;
    if (pan) event.preventDefault();
    stage.setPointerCapture(event.pointerId);
    this.gesture = {
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      left: stage.scrollLeft,
      top: stage.scrollTop,
      pan,
      stage,
      request,
    };
  }

  protected drag(event: PointerEvent) {
    const gesture = this.gesture;
    if (!gesture?.pan || gesture.pointer !== event.pointerId || gesture.request !== this.request())
      return;
    gesture.stage.scrollTo(
      gesture.left + gesture.x - event.clientX,
      gesture.top + gesture.y - event.clientY,
    );
  }

  protected finish(event: PointerEvent) {
    const gesture = this.gesture;
    if (!gesture || gesture.pointer !== event.pointerId) return;
    this.release();
    if (gesture.pan || gesture.request !== this.request()) return;
    const step = imageSwipe(
      event.clientX - gesture.x,
      event.clientY - gesture.y,
      gesture.stage.matches(":dir(rtl)"),
    );
    if (step) this.show(this.index() + step);
  }

  protected release(event?: PointerEvent) {
    const gesture = this.gesture;
    if (!gesture || (event && event.pointerId !== gesture.pointer)) return;
    this.gesture = null;
    if (gesture.stage.hasPointerCapture(gesture.pointer))
      gesture.stage.releasePointerCapture(gesture.pointer);
  }
}
