import { type JsyDisplaySettings, JsySurface } from "@24vlh/jsy-angular";
import {
  JsyEmbed,
  type JsyEmbedFilm,
  JsyPlaybackGroup,
  JsyPlayer,
  type JsyProgrammeEntry,
  JsyProgrammeQueue,
  type JsyVideoSource,
} from "@24vlh/jsy-angular/media";
import { JsyLiveEvent, JsyLiveLabel, JsyPreview, JsyPreviewFrame } from "@24vlh/jsy-angular/people";
import { Component, computed, signal } from "@angular/core";

const picture = (field: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540"><defs><pattern id="busy" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="white"/><rect width="7" height="14" fill="black"/></pattern></defs><rect width="960" height="540" fill="${field}"/></svg>`,
  )}`;
const PICTURES = {
  white: picture("white"),
  black: picture("black"),
  busy: picture("url(#busy)"),
  gone: "data:image/png,nothing",
};
const START = Date.UTC(2027, 0, 16, 19);

/** Every place where words can stand on a picture or below it. */
@Component({
  selector: "parts-on-picture",
  imports: [
    JsyEmbed,
    JsyLiveEvent,
    JsyLiveLabel,
    JsyPlaybackGroup,
    JsyPlayer,
    JsyPreview,
    JsyPreviewFrame,
    JsyProgrammeQueue,
    JsySurface,
  ],
  template: `
    <h1>Words on pictures</h1>
    <div class="jsy-stack" [jsySurface]="{ appearance: look() }">
      <div class="jsy-stack" jsyPlaybackGroup>
        <div id="player"><jsy-player [source]="film()" [titleOnPicture]="on()" [lengthOnPicture]="on()" [startAllowed]="on()"/></div>
        <figure id="outside" [jsyEmbed]="outside()" [titleOnPicture]="on()" [lengthOnPicture]="on()"
          [(allowed)]="allowed"></figure>
      </div>
      <div class="jsy-grid">
        <div id="small-player"><jsy-player [source]="film()" [lengthOnPicture]="on()" [startAllowed]="false"/></div>
        <figure id="small-outside" [jsyEmbed]="outside()" [lengthOnPicture]="on()"></figure>
        <div id="queue" class="jsy-playlist"><jsy-programme-queue [entries]="entries()" activeId="b" [lengthOnPicture]="on()"/></div>
        <article id="card" jsyPreview class="jsy-card">
          <div class="jsy-card__media" [jsyPreviewFrame]="address()" label="3 boats" film="/films/north-basin.webm"
            [note]="on() ? '3 parts' : null"></div>
          <div class="jsy-card__body"><h3 class="jsy-card__title"><a class="jsy-preview__open" href="/far">3 boats</a></h3></div>
        </article>
        <div id="event"><jsy-live-event heading="3 boats return" state="live" note="2 hours" href="/far"
          [picture]="address()" [stateOnPicture]="on()" [start]="start" [end]="start + 7200000"/></div>
        <div id="label" class="jsy-card__media jsy-media"><img alt="" [src]="address()">
          @if (on()) { <jsy-live-label onPicture state="recording" [start]="start" [end]="start + 7200000"/> }
        </div>
      </div>
    </div>
    <button type="button" id="turn" (click)="on.set(!on())">Words on the pictures</button>
    @for (name of names; track name) {
      <button type="button" [id]="name" (click)="kind.set(name)">{{ name }}</button>
    }
    @for (name of looks; track name) {
      <button type="button" [id]="name" (click)="look.set(name)">{{ name }}</button>
    }
  `,
})
export class OnPicture {
  readonly names = ["white", "black", "busy", "gone"] as const;
  readonly looks = ["light", "dark", "contrast"] as const;
  readonly look = signal<JsyDisplaySettings["appearance"]>("light");
  readonly kind = signal<keyof typeof PICTURES>("white");
  readonly on = signal(false);
  readonly allowed = signal(false);
  readonly start = START;
  readonly address = computed(() => PICTURES[this.kind()]);
  readonly film = computed<JsyVideoSource>(() => ({
    id: "crests",
    title: "3 crests at the Donaudampfschifffahrtsgesellschaftspier",
    src: "/films/north-basin.webm",
    poster: this.address(),
    width: 960,
    height: 540,
    duration: 3665,
    description: "2 of them are level.",
    cues: [{ seconds: 0, text: "The water rises." }],
  }));
  readonly outside = computed<JsyEmbedFilm>(() => ({
    id: "bunny",
    title: "4 friends and one Big Buck Bunny",
    href: "https://youtu.be/aqz-KE-bpKQ",
    poster: this.address(),
    duration: 635,
  }));
  readonly entries = computed<readonly JsyProgrammeEntry[]>(() =>
    ["a", "b"].map((id) => ({
      id,
      title: `7 tides, part ${id}`,
      href: `/far?film=${id}`,
      poster: this.address(),
      duration: 3665,
    })),
  );
}
