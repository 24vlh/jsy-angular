import { playIcon } from "@24vlh/jsy-css/icons/core.js";
import { Component, computed, input, type Signal } from "@angular/core";
import { JsyIcon, type JsyIconData } from "../icon";
import type { JsyPictureGridLabels } from "../labels";
import type { JsySelection } from "../selection";
import type { JsyGridPicture } from "./grid-state";
import { JsyPicture } from "./picture";
import { clock } from "./playback";

/** What a tile reads and asks for. The signals themselves, so a change reaches the tiles by them. */
export interface PictureTiles {
  readonly at: Signal<number>;
  readonly current: Signal<string | null>;
  readonly selection: Signal<JsySelection | null>;
  readonly words: Signal<JsyPictureGridLabels>;
  open(event: MouseEvent, picture: JsyGridPicture): void;
  tick(id: string, event: MouseEvent, box: HTMLInputElement): void;
}

/**
 * One picture of the grid. Each one decides alone whether a key or a choice concerns it. In the
 * page of the grid Angular would check every binding of thousands of pictures again.
 */
@Component({
  selector: "li[jsyPictureTile]",
  imports: [JsyIcon, JsyPicture],
  host: { class: "jsy-tile" },
  template: `
    @let it = picture();
    <a class="jsy-tile__open" [href]="it.href ?? it.src" [attr.tabindex]="here() ? null : -1"
      [attr.aria-current]="isCurrent() ? 'true' : null" (click)="tiles().open($event, it)">
      <span class="jsy-tile__frame">
        <jsy-picture crop [src]="it.thumbnail ?? it.src" [alt]="it.alt"/>
        @if (it.seconds !== undefined) {
          <span class="jsy-tile__length"><svg [jsyIcon]="playIcon"></svg><time [attr.datetime]="'PT' + it.seconds + 'S'">{{ clock(it.seconds) }}</time></span>
        }
      </span>
      <span class="jsy-tile__name">{{ it.title }}</span>
      @if (it.detail) { <span class="jsy-tile__detail">{{ it.detail }}</span> }
      @if (chosen()) { <span class="jsy-sr-only">{{ tiles().words().chosen }}</span> }
    </a>
    @if (choosable()) {
      <label class="jsy-tile__select" (mousedown)="hold($event)" (click)="reach($event, box)"><input #box type="checkbox"
        class="jsy-checkbox" tabindex="-1" [attr.aria-label]="tiles().words().select(it.title)" [checked]="chosen()"
        (click)="tiles().tick(it.id, $event, box)"></label>
    }
  `,
})
export class PictureTile {
  readonly picture = input.required<JsyGridPicture>({ alias: "jsyPictureTile" });
  readonly index = input.required<number>();
  readonly tiles = input.required<PictureTiles>();
  protected readonly here = computed(() => this.tiles().at() === this.index());
  protected readonly isCurrent = computed(() => this.tiles().current() === this.picture().id);
  protected readonly choosable = computed(() => this.tiles().selection() !== null);
  protected readonly chosen = computed(
    () => this.tiles().selection()?.has(this.picture().id) ?? false,
  );
  protected readonly playIcon: JsyIconData = playIcon;
  protected readonly clock = clock;

  // A press with Shift would mark the words between two pictures.
  protected hold(event: MouseEvent) {
    if (event.shiftKey) event.preventDefault();
  }

  // Firefox passes a press on a label to its box only without Shift.
  protected reach(event: MouseEvent, box: HTMLInputElement) {
    if (!event.shiftKey || event.target === box) return;
    event.preventDefault();
    this.tiles().tick(this.picture().id, event, box);
  }
}
