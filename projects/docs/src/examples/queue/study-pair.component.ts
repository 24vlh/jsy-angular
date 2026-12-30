import {
  JsyPlayer,
  type JsyProgrammeEntry,
  JsyProgrammeQueue,
  type JsyVideoSource,
} from "@24vlh/jsy-angular/media";
import { Component, computed, signal } from "@angular/core";

@Component({
  selector: "study-pair",
  imports: [JsyPlayer, JsyProgrammeQueue],
  templateUrl: "./study-pair.component.html",
})
export class StudyPair {
  // One record serves the player and the list. "href" is the page of the film.
  readonly films: readonly (JsyVideoSource & JsyProgrammeEntry)[] = [
    {
      id: "north",
      title: "Two equal peaks",
      href: "films/north-basin.webm",
      src: "films/north-basin.webm",
      poster: "films/north-basin.png",
      width: 960,
      height: 540,
      duration: 12,
      language: "en",
      cues: [
        { seconds: 0, text: "The water rises." },
        { seconds: 3, text: "[Chime] The tide peaks, then falls." },
        { seconds: 6, text: "The water rises again." },
        { seconds: 9, text: "[Chime] The two peaks are level." },
      ],
    },
    {
      id: "quay",
      title: "Uneven peaks",
      href: "films/south-quay.webm",
      src: "films/south-quay.webm",
      poster: "films/south-quay.png",
      width: 960,
      height: 540,
      duration: 16,
      language: "en",
      cues: [
        { seconds: 0, text: "The water dips and rises." },
        { seconds: 4, text: "[Chime] The first crest is low." },
        { seconds: 8, text: "The water drops, then climbs." },
        { seconds: 13, text: "[Higher chime] The second crest is higher." },
      ],
    },
  ];
  readonly active = signal<string | null>("north");
  readonly film = computed(() => this.films.find((film) => film.id === this.active()) ?? null);
  readonly next = signal(false);
}
