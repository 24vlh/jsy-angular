import { JsyButton, JsyPopover } from "@24vlh/jsy-angular";
import {
  JsyBookmarks,
  JsyQuestion,
  JsyReading,
  JsyReadingSection,
  JsyRecall,
  JsySaved,
  JsySharing,
} from "@24vlh/jsy-angular/content";
import {
  JsyEmbed,
  type JsyEmbedFilm,
  JsyImageFigure,
  type JsyImageItem,
  JsyImageViewer,
  JsyPlaybackGroup,
  JsyPlayer,
  JsySpot,
  JsySpots,
  type JsyVideoSource,
} from "@24vlh/jsy-angular/media";
import { Component, signal } from "@angular/core";

const picture = (colour: string) =>
  `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='60'%3E%3Crect width='80' height='60' fill='${colour}'/%3E%3C/svg%3E`;

/** Films, pictures, reading and sharing. The checks supply the films and the player of YouTube. */
@Component({
  selector: "parts-media",
  imports: [
    JsyBookmarks,
    JsyButton,
    JsyEmbed,
    JsyImageFigure,
    JsyImageViewer,
    JsyPlaybackGroup,
    JsyPlayer,
    JsyPopover,
    JsyQuestion,
    JsyReading,
    JsyReadingSection,
    JsyRecall,
    JsySaved,
    JsySharing,
    JsySpot,
    JsySpots,
  ],
  template: `
    <h1>Media</h1>
    <div jsyPlaybackGroup class="jsy-stack">
      <div id="own-film"><jsy-player #own headingLevel="2" [source]="film()" [requestedTime]="2"/></div>
      <button type="button" id="other-cut" (click)="cut()">Another cut</button>
      <button type="button" id="start" (click)="own.play()">Start the film</button>
      <div id="live"><jsy-player headingLevel="2" [startAllowed]="false" [source]="broadcast"/></div>
      <figure id="outside" headingLevel="2" [jsyEmbed]="outside" [allowed]="false"
        (allowedChange)="asked.set($event)"><a jsyEmbedInstead href="/far" class="jsy-link">See the timetable</a></figure>
      <span id="asked">{{ asked() }}</span>
      <dialog #theatre id="theatre" class="jsy-theatre"><button type="button" (click)="theatre.close()">Leave</button></dialog>
      <button type="button" id="enter" (click)="theatre.showModal()">Enter the theatre</button>
    </div>

    <jsy-image-viewer [items]="pictures()" [(activeId)]="shown">
      @for (item of all; track item.id) { <figure [jsyImageFigure]="item.id"></figure> }
    </jsy-image-viewer>
    <button type="button" id="remove" (click)="remove()">Remove the second picture</button>

    <div id="pane">
      <article jsyReading="notes" [readIds]="[]" (readRequested)="refused.set($event.sectionId)">
        @for (part of parts; track part) {
          <ng-template [jsyReadingSection]="part" [heading]="'About ' + part">
            @for (line of lines; track line) { <p>Line {{ line }} about {{ part }}.</p> }
          </ng-template>
        }
      </article>
    </div>
    <span id="refused">{{ refused() }}</span>

    <form id="quiz">
      <jsy-question [question]="question()" (answerRequested)="$event.complete({ message: 'Right', marks: [{ id: 'a', state: 'correct' }] })"/>
      <button type="reset">Empty the form</button>
    </form>
    <button type="button" id="again" (click)="question.set(ask())">The same question again</button>
    <div id="recall"><jsy-recall [card]="card()"/></div>
    <button type="button" id="next-card" (click)="card.set({ id: 'two', prompt: 'Second', answer: 'Two' })">Next card</button>

    <button type="button" id="saved" jsyButton [(jsySaved)]="saved">Save</button>
    <span id="is-saved">{{ saved() }}</span>
    <div id="history"><jsy-bookmarks [collection]="{ profileId: 'a', revision: 0, items: [] }"
      [history]="{ enabled: false, items: [] }"/></div>
    <div id="share"><jsy-sharing address="https://example.org/pier" heading="The pier" (shared)="said.set('shared')" (copied)="said.set('copied')"/></div>
    <span id="said">{{ said() }}</span>

    <div class="jsy-spots"><figure class="jsy-spots__view">
      <div id="notes" jsySpots width="80" height="60">
        <img [src]="all[0].src" alt="Two notes on one point">
        @for (note of [1, 2]; track note) {
          <button look="number" [jsySpot]="{ x: 40, y: 50 }" [jsyPopover]="words" [jsyPopoverContext]="{ $implicit: note }"
            [jsyPopoverLabel]="'Note ' + note" [attr.aria-label]="'Note ' + note">{{ note }}</button>
        }
        <span class="jsy-spot jsy-spot--number" id="placing" style="--jsy-spot-x: 40; --jsy-spot-y: 50">+</span>
      </div>
    </figure></div>
    <ng-template #words let-note><p>Words of note {{ note }}</p></ng-template>
  `,
})
export class Media {
  readonly film = signal<JsyVideoSource>({
    id: "north",
    title: "Two peaks",
    src: "/films/north-basin.webm",
    sources: [{ src: "/films/missing.webm", type: "video/webm" }],
    cues: [
      { seconds: 0, text: "Low water" },
      { seconds: 3, text: "First crest" },
    ],
  });
  readonly broadcast: JsyVideoSource = {
    id: "harbour",
    title: "The harbour now",
    src: "/live.webm",
    live: true,
  };
  readonly outside: JsyEmbedFilm = {
    id: "bunny",
    title: "Big Buck Bunny",
    href: "https://youtu.be/aqz-KE-bpKQ",
  };
  readonly asked = signal<boolean | null>(null);

  readonly all: readonly JsyImageItem[] = ["teal", "coral", "gold"].map((colour) => ({
    id: colour,
    title: `A ${colour} field`,
    alt: `Only ${colour}`,
    src: picture(colour),
    width: 80,
    height: 60,
  }));
  readonly pictures = signal(this.all);
  readonly shown = signal<string | null>(null);

  readonly parts = ["wind", "water", "rock"];
  readonly lines = Array.from({ length: 20 }, (_, index) => index);
  readonly refused = signal("");

  readonly ask = () => ({
    id: "unit",
    prompt: "Which one?",
    options: [
      { id: "a", label: "This one" },
      { id: "b", label: "That one" },
    ],
  });
  readonly question = signal(this.ask());
  readonly card = signal({ id: "one", prompt: "First", answer: "One" });
  readonly saved = signal(false);
  readonly said = signal("");

  cut() {
    this.film.update((film) => ({ ...film, src: "/films/south-quay.webm", revision: "2" }));
  }

  remove() {
    this.pictures.set(this.all.filter((item) => item.id !== "coral"));
  }
}
