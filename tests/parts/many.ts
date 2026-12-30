import { JsySelection } from "@24vlh/jsy-angular";
import { JsySelectionBar } from "@24vlh/jsy-angular/data";
import {
  type JsyGridOpening,
  type JsyGridPicture,
  type JsyGridSize,
  JsyPictureGrid,
} from "@24vlh/jsy-angular/media";
import { afterNextRender, Component, computed, inject, signal } from "@angular/core";
import { ActivatedRoute } from "@angular/router";
import { read } from "./read";

const drawn = (hue: number) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="120"><path fill="hsl(${hue} 50% 40%)" d="M0 0h160v120H0z"/></svg>`,
  )}`;
const LOST = 5;
const ALL: readonly JsyGridPicture[] = Array.from({ length: 2000 }, (_, index) => ({
  get id() {
    return read(`p${index + 1}`);
  },
  title: `Boat ${index + 1}`,
  src: drawn((index * 7) % 360),
  thumbnail: index + 1 === LOST ? "/lost.png" : undefined,
  alt: `Boat ${index + 1} at the quay`,
  href: `/many?boat=${index + 1}`,
  detail: index % 10 === 9 ? "Film" : "Picture",
  seconds: index % 10 === 9 ? 72 : undefined,
}));

/** Two thousand pictures. Whoever leaves and comes back finds the place and the choice. */
@Component({
  selector: "parts-many",
  imports: [JsyPictureGrid, JsySelectionBar],
  template: `
    <h1>Boats</h1>
    <p>
      <button type="button" id="leave" (click)="here.set(false)">Leave</button>
      <button type="button" id="back" (click)="back()">Come back</button>
      <button type="button" id="few" (click)="search.set('77')">Only 77</button>
      <button type="button" id="every" (click)="search.set('')">Every boat</button>
      <button type="button" id="small" (click)="size.set('small')">Small</button>
      <button type="button" id="large" (click)="size.set('large')">Large</button>
      <button type="button" id="refuse" (click)="refused.set(true)">Refuse</button>
      <button type="button" id="slow" (click)="slow.set(true)">New pictures with each choice</button>
    </p>
    <p id="said">{{ said() }}</p>
    <button type="button" id="before">Before</button>
    @if (here()) {
      <div class="jsy-selection">
        <jsy-picture-grid #grid label="Boats" [pictures]="boats()" [size]="size()" [selection]="chosen()"
          (selectionChange)="choose($event)" [(place)]="place" [current]="open()" (openRequested)="show($event)"/>
        <section jsySelectionBar label="Selected boats" [shown]="grid.ids()" [matches]="grid.ids().length" [(selection)]="chosen"></section>
      </div>
    }
    <button type="button" id="after">After</button>
    <p id="gone"><button type="button" id="remove" (click)="remove()">Remove the open one</button></p>
  `,
})
export class Many {
  private readonly all = signal(ALL.slice(0, inject(ActivatedRoute).snapshot.data["count"]));
  readonly here = signal(true);
  /**
   * The short list stands in the page of the server. The long one arrives after the page, as in an
   * application whose pictures belong to one person.
   */
  private readonly arrived = signal(this.all().length < ALL.length);
  readonly search = signal("");
  readonly size = signal<JsyGridSize>("standard");
  readonly refused = signal(false);
  readonly chosen = signal(JsySelection.none);
  readonly place = signal<string | null>(null);
  readonly open = signal<string | null>(null);
  readonly slow = signal(false);
  readonly boats = computed(() => {
    if (this.slow()) this.chosen();
    return this.arrived() ? this.all().filter(({ title }) => title.includes(this.search())) : [];
  });
  readonly said = computed(
    () => `${this.chosen().count(this.all().length)} chosen, open ${this.open() ?? "none"}`,
  );

  constructor() {
    afterNextRender(() => this.arrived.set(true));
  }

  choose(selection: JsySelection) {
    if (!this.refused()) this.chosen.set(selection);
  }

  show({ picture, event }: JsyGridOpening) {
    event.preventDefault();
    this.open.set(picture.id);
  }

  back() {
    this.arrived.set(false);
    this.here.set(true);
    setTimeout(() => this.arrived.set(true), 300);
  }

  remove() {
    this.all.update((boats) => boats.filter(({ id }) => id !== this.open()));
  }
}
