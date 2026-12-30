import { playIcon } from "@24vlh/jsy-css/icons/core.js";
import { DOCUMENT } from "@angular/common";
import {
  afterNextRender,
  afterRenderEffect,
  Component,
  computed,
  type ElementRef,
  Injector,
  inject,
  input,
  linkedSignal,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { counted } from "../amounts";
import { injectDrawNow } from "../draw-now";
import { JsyIcon, type JsyIconData } from "../icon";
import { uniqueId } from "../ids";
import { keepFocus } from "../keep-focus";
import { injectLabels, type JsyPictureGridLabels } from "../labels";
import { injectLinkFollower, plainPress } from "../links";
import { usableRows } from "../rows";
import type { JsyChosen, JsySelection } from "../selection";
import { injectShiftPress } from "../shift-press";
import {
  type JsyGridOpening,
  type JsyGridPicture,
  type JsyGridSize,
  tileAfter,
} from "./grid-state";
import { JsyPicture } from "./picture";
import { clock } from "./playback";

/**
 * Many pictures and films. The whole grid is one stop for the Tab key and the arrow keys move in it.
 * The choice belongs to the pictures, so it stays when their order or the search changes.
 */
@Component({
  selector: "jsy-picture-grid",
  imports: [JsyIcon, JsyPicture],
  host: { class: "jsy-stack jsy-stack--tight" },
  template: `
    @if (ids().length && (selection() || keys())) {
      <div class="jsy-cluster">
        @if (selection(); as chosen) {
          <label class="jsy-choice"><input #every type="checkbox" class="jsy-checkbox" [checked]="chosen.shown(ids()) === 'all'"
            [indeterminate]="chosen.shown(ids()) === 'some'" (click)="tickEvery(every)"><span>{{ words().every(ids().length) }}</span></label>
        }
        @if (keys()) { <p class="jsy-text-muted" [id]="id">{{ selection() ? words().keys : words().keysToOpen }}</p> }
      </div>
    }
    <ul #list class="jsy-tiles" [attr.aria-label]="label()" [attr.aria-describedby]="keys() && ids().length ? id : null"
      [attr.data-jsy-tile-size]="size() === 'standard' ? null : size()" (keydown)="press($event)">
      @for (picture of shown(); track picture.id; let index = $index) {
        <li class="jsy-tile" (focusin)="place.set(picture.id)">
          <a class="jsy-tile__open" [href]="picture.href ?? picture.src" [attr.tabindex]="index === at() ? null : -1"
            [attr.aria-current]="picture.id === current() ? 'true' : null" (click)="open($event, picture)">
            <span class="jsy-tile__frame">
              <jsy-picture crop [src]="picture.thumbnail ?? picture.src" [alt]="picture.alt"/>
              @if (picture.seconds !== undefined) {
                <span class="jsy-tile__length"><svg [jsyIcon]="playIcon"></svg><time [attr.datetime]="'PT' + picture.seconds + 'S'">{{ clock(picture.seconds) }}</time></span>
              }
            </span>
            <span class="jsy-tile__name">{{ picture.title }}</span>
            @if (picture.detail) { <span class="jsy-tile__detail">{{ picture.detail }}</span> }
            @if (selection()?.has(picture.id)) { <span class="jsy-sr-only">{{ words().chosen }}</span> }
          </a>
          @if (selection(); as chosen) {
            <label class="jsy-tile__select" (mousedown)="hold($event)" (click)="reach($event, picture.id, box)"><input #box type="checkbox"
              class="jsy-checkbox" tabindex="-1" [attr.aria-label]="words().select(picture.title)" [checked]="chosen.has(picture.id)"
              (click)="tick(picture.id, withShift($event), box)"></label>
          }
        </li>
      }
    </ul>
  `,
})
export class JsyPictureGrid {
  readonly pictures = input.required<readonly JsyGridPicture[]>();
  /** What the grid shows, such as "Pictures of the pier". */
  readonly label = input.required<string>();
  readonly size = input<JsyGridSize>("standard");
  /** Without a selection nothing can be chosen. */
  readonly selection = input<JsySelection | null>(null);
  readonly selectionChange = output<JsySelection>();
  /** The ID of the picture that is open beside the grid. */
  readonly current = input<string | null>(null);
  /** The ID of the picture where the person is. Keep it, and the grid comes back to this place. */
  readonly place = model<string | null>(null);
  /** Somebody opens a picture. The choice stays as it is. */
  readonly openRequested = output<JsyGridOpening>();
  readonly labels = input<Partial<JsyPictureGridLabels>>({});
  protected readonly shown = computed(() => usableRows("pictures", this.pictures()));
  /** The IDs that are shown, in this order. The bar for the choice needs them. */
  readonly ids = computed(() => this.shown().map(({ id }) => id));

  protected readonly words = injectLabels(
    "pictureGrid",
    {
      select: (name: string) => `Select ${name}`,
      chosen: "Selected",
      every: (count: number) => `Select all ${counted(count)}`,
      keys: "Arrow keys move, Space selects and Enter opens.",
      keysToOpen: "Arrow keys move and Enter opens.",
    },
    this.labels,
  );
  protected readonly playIcon: JsyIconData = playIcon;
  protected readonly clock = clock;
  protected readonly id = uniqueId("grid-keys");
  /** The keys help only where there is a keyboard. */
  protected readonly keys = signal<boolean | null>(null);
  private readonly list = viewChild.required<ElementRef<HTMLElement>>("list");
  private readonly follow = injectLinkFollower();
  private readonly injector = inject(Injector);
  private readonly document = inject(DOCUMENT);
  private readonly drawNow = injectDrawNow();
  protected readonly withShift = injectShiftPress();
  private anchor: string | null = null;
  /** When the picture where the person was goes, its neighbour takes the place. */
  protected readonly at = linkedSignal<{ ids: readonly string[]; place: string | null }, number>({
    source: () => ({ ids: this.ids(), place: this.place() }),
    computation: ({ ids, place }, previous) => {
      const at = place === null ? 0 : ids.indexOf(place);
      return at >= 0 ? at : Math.max(0, Math.min(previous?.value ?? 0, ids.length - 1));
    },
  });

  constructor() {
    const { defaultView } = this.document;
    keepFocus(this.ids, () => this.links()[this.at()]);
    let settled = false;
    afterRenderEffect(() => {
      if (settled || !this.ids().length) return;
      // The words about the keys come first, because they push the pictures away.
      if (this.keys() === null) {
        this.keys.set(!defaultView?.matchMedia("(hover: none)").matches);
        return;
      }
      settled = true;
      untracked(() => {
        // Somebody comes back. The page shows where they were and leaves the focus alone. What is
        // inside a tile has no place before the browser draws it, so the tile itself comes into view.
        const tile = this.at() ? this.list().nativeElement.children[this.at()] : null;
        tile?.scrollIntoView({ block: "center" });
        if (tile) this.keepInView(tile, "center", () => tile.isConnected);
      });
    });
  }

  protected press(event: KeyboardEvent) {
    const command = event.ctrlKey || event.metaKey;
    if (event.altKey || !this.ids().length) return;
    this.drawNow();
    const selection = this.selection();
    if (command) {
      if (!selection || event.key.toLowerCase() !== "a") return;
      event.preventDefault();
      this.selectionChange.emit(selection.set(this.ids(), true));
    } else if (event.key === " ") {
      // The space bar already works on the box itself.
      if (!selection || !(event.target as Element).matches(".jsy-tile__open")) return;
      event.preventDefault();
      this.tick(this.ids()[this.at()], event.shiftKey);
    } else this.move(event);
  }

  protected open(event: MouseEvent, picture: JsyGridPicture) {
    if (plainPress(event)) this.openRequested.emit({ picture, event });
    this.follow(event);
  }

  // A press with Shift would mark the words between two pictures.
  protected hold(event: MouseEvent) {
    if (event.shiftKey) event.preventDefault();
  }

  // Firefox passes a press on a label to its box only without Shift.
  protected reach(event: MouseEvent, id: string, box: HTMLInputElement) {
    if (!event.shiftKey || event.target === box) return;
    event.preventDefault();
    this.tick(id, true, box);
  }

  /** With Shift everything between the last picture and this one, by pointer and by key. */
  protected tick(id: string, range: boolean, box?: HTMLInputElement) {
    this.drawNow();
    const selection = this.selection();
    if (!selection) return;
    const from = range ? this.start() : id;
    this.anchor = id;
    this.selectionChange.emit(
      from === id ? selection.toggle(id) : selection.range(this.ids(), from, id),
    );
    if (box) this.settle(box, () => (this.selection()?.has(id) ? "all" : "none"));
  }

  /** Everything that is shown, such as all that a search found. */
  protected tickEvery(box: HTMLInputElement) {
    this.drawNow();
    const state = () => this.selection()?.shown(this.ids()) ?? "none";
    this.anchor = null;
    const chosen = this.selection()?.set(this.ids(), state() !== "all");
    if (chosen) this.selectionChange.emit(chosen);
    this.settle(box, state);
  }

  // The browser has changed the box already. Show what the application accepted.
  private settle(box: HTMLInputElement, state: () => JsyChosen) {
    afterNextRender(
      {
        write: () => {
          box.checked = state() === "all";
          box.indeterminate = state() === "some";
        },
      },
      { injector: this.injector },
    );
  }

  private move(event: KeyboardEvent) {
    const list = this.list().nativeElement;
    const style = getComputedStyle(list);
    const ids = this.ids();
    const at = this.at();
    const next = tileAfter(event.key, {
      at,
      columns: style.gridTemplateColumns.split(" ").length,
      count: ids.length,
      rtl: style.direction === "rtl",
    });
    if (next === null) return;
    event.preventDefault();
    const selection = this.selection();
    if (selection && event.shiftKey) {
      // The range follows the keys, so on the way back it takes fewer.
      const from = this.start();
      this.anchor = from;
      this.selectionChange.emit(
        selection.range(ids, from, ids[at], false).range(ids, from, ids[next], true),
      );
    }
    const link = this.links()[next];
    link?.focus();
    if (link) this.keepInView(link, "nearest", () => this.document.activeElement === link);
  }

  /**
   * A far tile gets its real height only when it comes near, and that moves the ones behind it.
   * Firefox and Safari then leave the picture outside the window, so the next two frames look again.
   */
  private keepInView(part: Element, block: "center" | "nearest", still: () => boolean, looks = 2) {
    requestAnimationFrame(() => {
      if (!still()) return;
      part.scrollIntoView({ block });
      if (looks > 1) this.keepInView(part, block, still, looks - 1);
    });
  }

  /** Where a range begins. */
  private start() {
    const ids = this.ids();
    return this.anchor !== null && ids.includes(this.anchor) ? this.anchor : ids[this.at()];
  }

  private links() {
    return this.list().nativeElement.querySelectorAll<HTMLElement>(".jsy-tile__open");
  }
}
