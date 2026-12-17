import { JsyProgrammeQueue, type JsyQueueLabels } from "@24vlh/jsy-angular/media";
import { Component, computed, signal } from "@angular/core";

@Component({
  selector: "chapter-notes",
  imports: [JsyProgrammeQueue],
  template: `
  <div class="jsy-playlist">
    <div class="jsy-playlist__layout">
      <article class="jsy-card">
        <div class="jsy-card__body" aria-live="polite">
          <small>Listening guide</small>
          <h3 class="jsy-card__title">{{note().title}}</h3>
          <p>{{note().text}}</p>
          <a class="jsy-link" [href]="note().href">Open the film at this moment</a>
        </div>
      </article>
      <jsy-programme-queue programmeId="notes" windowId="one" activeId="quay"
        [labels]="labels" [entries]="entries" [seconds]="moment()"
        (selectionRequested)="moment.set($event.seconds)"/>
    </div>
  </div>
 `,
})
export class ChapterNotes {
  readonly labels: JsyQueueLabels = {
    title: "South quay",
    chapters: "Listening points",
    findCurrent: "Find current",
    position: () => "Field recording",
  };
  readonly moment = signal(4);
  private readonly notes = [
    {
      seconds: 0,
      title: "Start in silence",
      text: "Watch the line dip. The soundtrack leaves space before the first chime.",
    },
    {
      seconds: 4,
      title: "Listen for the low note",
      text: "A short note marks the first peak. Remember its pitch as the water recedes.",
    },
    {
      seconds: 13,
      title: "Compare the high note",
      text: "The last peak is taller. The higher note lets you hear that difference without watching the graph.",
    },
  ].map((note) => ({ ...note, href: `films/south-quay.webm#t=${note.seconds}` }));
  readonly note = computed(
    () => this.notes.find((n) => n.seconds === this.moment()) ?? this.notes[0],
  );
  readonly entries = [
    {
      id: "quay",
      title: "Uneven peaks",
      href: this.notes[0].href,
      poster: "films/south-quay.png",
      duration: 16,
      chapters: this.notes,
    },
  ];
}
