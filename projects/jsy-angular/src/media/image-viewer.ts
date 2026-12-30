import {
  arrowLeftIcon,
  arrowRightIcon,
  closeIcon,
  zoomInIcon,
  zoomOutIcon,
} from "@24vlh/jsy-css/icons/core.js";
import {
  afterRenderEffect,
  booleanAttribute,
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
  untracked,
  viewChild,
  type WritableSignal,
} from "@angular/core";
import { counted } from "../amounts";
import { JsyButton } from "../button";
import { type JsyCloseReason, JsyDialog } from "../dialog";
import { JsyIcon, type JsyIconData } from "../icon";
import { uniqueId } from "../ids";
import { injectLabels, type JsyImageLabels } from "../labels";
import { plainPress } from "../links";
import { imageOffset, imageSwipe, type JsyImageItem, usableImages } from "./image-state";

type ImageState = "loading" | "ready" | "failed";

interface Shown {
  readonly id: string;
  readonly src: string;
  readonly attempt: number;
}

interface Request extends Shown {
  readonly token: symbol;
  readonly srcset: string | null;
}

const sameShown = (a: Shown | null, b: Shown | null) =>
  a?.id === b?.id && a?.src === b?.src && a?.attempt === b?.attempt;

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
    @let text = words();
    @let item = current();
    <dialog #panel jsyDialog #modal="jsyDialog" class="jsy-viewer jsy-dialog--scroll"
      [titleId]="titleId()" [opened]="!!item" [initialFocus]="dismiss" [returnTarget]="returnTarget()"
      (closeRequested)="dismissViewer($event)" (closed)="land()" (keydown)="navigate($event)">
      <span class="jsy-sr-only" [id]="titleId()">{{text.title}}</span>
      <div class="jsy-viewer__controls">
        @if (images().length > 1) {
          <button jsyButton class="jsy-button--icon" type="button" [attr.aria-label]="text.previous"
            [softDisabled]="index() <= 0" (click)="show(index() - 1)">
            <svg class="jsy-viewer__arrow" [jsyIcon]="arrowLeftIcon"></svg>
          </button>
          <button jsyButton class="jsy-button--icon" type="button" [attr.aria-label]="text.next"
            [softDisabled]="index() >= images().length - 1" (click)="show(index() + 1)">
            <svg class="jsy-viewer__arrow" [jsyIcon]="arrowRightIcon"></svg>
          </button>
        }
        <output class="jsy-viewer__position" aria-atomic="true" dir="auto">
          @if (item) { {{text.position(index()+1,images().length)}}<span class="jsy-sr-only">, {{item.title}}</span> }
        </output>
        @if (zoomAllowed()) {
          <button jsyButton class="jsy-button--icon" type="button" [attr.aria-label]="zoomName()"
            [title]="zoomName()" [softDisabled]="state() !== 'ready'" (click)="zoom()">
            <svg [jsyIcon]="detail() ? zoomOutIcon : zoomInIcon"></svg>
          </button>
        }
        <button #dismiss jsyButton class="jsy-button--icon" type="button" [attr.aria-label]="text.close"
          [title]="text.close" (click)="modal.requestClose()">
          <svg [jsyIcon]="closeIcon"></svg>
        </button>
      </div>
      <figure class="jsy-figure jsy-dialog__body">
        <section #stage class="jsy-viewer__stage" [class.jsy-viewer__stage--detail]="detail()"
          [attr.aria-label]="text.detail" [attr.aria-busy]="item && state() === 'loading' ? 'true' : null"
          [tabIndex]="detail() ? 0 : -1" (pointerdown)="start($event)" (pointermove)="drag($event)"
          (pointerup)="finish($event)" (pointercancel)="release($event)" (lostpointercapture)="release($event)">
          @if (item) {
            @if (state() === 'failed') {
              <p role="status">{{text.unavailable}} {{item.alt}}</p>
              <button type="button" jsyButton (click)="retry()">{{text.retry}}</button>
            } @else if (request(); as source) {
              @if (state() === 'loading') { <p role="status">{{text.loading}}</p> }
              @for (attempt of [source]; track attempt.token) {
                <img [attr.sizes]="attempt.srcset ? '100vw' : null" [attr.srcset]="attempt.srcset"
                  [src]="attempt.src" [alt]="item.alt" draggable="false"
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
  protected readonly arrowLeftIcon: JsyIconData = arrowLeftIcon;
  protected readonly arrowRightIcon: JsyIconData = arrowRightIcon;
  protected readonly closeIcon: JsyIconData = closeIcon;
  protected readonly zoomInIcon: JsyIconData = zoomInIcon;
  protected readonly zoomOutIcon: JsyIconData = zoomOutIcon;
  readonly items = input.required<readonly JsyImageItem[]>();
  readonly labels = input<Partial<JsyImageLabels>>({});
  /** @internal */
  readonly words = injectLabels(
    "image",
    {
      title: "Pictures",
      enlarge: (title) => `Enlarge ${title}`,
      position: (number, total) => `${counted(number)} of ${counted(total)}`,
      previous: "Previous picture",
      next: "Next picture",
      close: "Close",
      detail: "Show in full size",
      fit: "Fit to the window",
      loading: "Loading the picture",
      unavailable: "This picture could not be loaded.",
      retry: "Try again",
    },
    this.labels,
  );
  readonly titleId = input(uniqueId("viewer"));
  readonly activeId = model<string | null>(null);
  readonly zoomAllowed = input(true, { transform: booleanAttribute });
  readonly returnTarget = input<HTMLElement | null>(null);
  readonly openRequested = output<string>();
  readonly currentChanged = output<string>();
  readonly closeRequested = output<JsyCloseReason>();
  readonly retryRequested = output<string>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>("panel");
  private readonly close = viewChild.required<ElementRef<HTMLButtonElement>>("dismiss");
  private readonly stage = viewChild.required<ElementRef<HTMLElement>>("stage");
  protected readonly images = computed(() => usableImages(this.items()));
  protected readonly index = computed(() =>
    this.images().findIndex((image) => image.id === this.activeId()),
  );
  protected readonly current = computed<JsyImageItem | null>(
    () => this.images()[this.index()] ?? null,
  );
  private readonly attempt = signal(0);

  // The actual image and its listeners belong to one attempt. Reordering or
  // editing a caption keeps it mounted. Returning to a previous source does not.
  private readonly shown = computed<Shown | null>(
    () => {
      const item = this.current();
      return item && { id: item.id, src: item.src, attempt: this.attempt() };
    },
    { equal: sameShown },
  );
  protected readonly detail = linkedSignal(() => {
    this.shown();
    this.zoomAllowed();
    return false;
  });
  protected readonly request = computed<Request | null>(
    () => {
      const shown = this.shown();
      // Only the file in "src" has the full size.
      const srcset = this.detail() ? null : (this.current()?.srcset ?? null);
      return shown && { ...shown, srcset, token: Symbol("image load") };
    },
    { equal: (a, b) => sameShown(a, b) && a?.srcset === b?.srcset },
  );
  protected readonly state: WritableSignal<ImageState> = linkedSignal<ImageState>(() => {
    this.request();
    return "loading";
  });
  protected readonly zoomName = computed(() =>
    this.detail() ? this.words().fit : this.words().detail,
  );
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private gesture: Gesture | null = null;
  private place = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.release());
    let last: string | undefined;
    afterRenderEffect(() => {
      const current = this.current();
      // A link can name a picture before the list is there. Only one that disappears closes.
      if (current) {
        last = current.id;
        this.place = this.index();
      } else if (last !== undefined && this.activeId() === last) this.activeId.set(null);
    });
    afterRenderEffect(() => {
      const index = this.index();
      if (index < 0 || this.state() !== "ready") return;
      const images = this.images();
      for (const image of [images[index + 1], images[index - 1]]) {
        if (!image) continue;
        const next = this.host.ownerDocument.createElement("img");
        next.sizes = "100vw";
        if (image.srcset) next.srcset = image.srcset;
        next.src = image.src;
      }
    });
    afterRenderEffect(() => {
      const request = this.request();
      const stage = this.stage().nativeElement;
      const detail = this.detail();
      // The full size has to be there before its middle is known.
      if (detail && this.state() !== "ready") return;
      this.release();
      if (!request) return;
      if (!detail) {
        stage.scrollTo(0, 0);
        if (stage.contains(stage.ownerDocument.activeElement)) this.close().nativeElement.focus();
        return;
      }
      const thumb = Array.from(this.host.querySelectorAll<HTMLElement>("[data-jsy-image]"))
        .find((element) => element.dataset.jsyImage === request.id)
        ?.querySelector("img");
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
    return this.images().find((image) => image.id === id);
  }

  /** Preserve link behaviour for modified clicks and browsers without modal dialogs. */
  open(event: MouseEvent, id: string) {
    untracked(() => {
      if (!plainPress(event)) return;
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
    });
  }

  protected dismissViewer(reason: JsyCloseReason) {
    this.activeId.set(null);
    this.closeRequested.emit(reason);
  }

  // The picture that opened the viewer can be gone. The one in its place takes the focus.
  protected land() {
    const { activeElement, body } = this.host.ownerDocument;
    // For a moment the focus still counts as inside the viewer that has just closed.
    const inside = this.dialog().nativeElement.contains(activeElement);
    if (activeElement && activeElement !== body && !inside) return;
    const links = this.host.querySelectorAll<HTMLElement>(".jsy-media__expand");
    links[Math.min(this.place, links.length - 1)]?.focus();
  }

  protected show(index: number) {
    const item = this.images()[index];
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
        this.show(this.images().length - 1);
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
    if (!event.buttons) {
      // The button came up where the page could not hear it.
      this.release();
      return;
    }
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
