import {
  JsyPlayer,
  type JsyPlayerLabels,
  JsyProgrammeQueue,
  type JsyProgrammeSelection,
  type JsyQueueLabels,
  type JsyVideoSource,
} from "@24vlh/jsy-angular/media";
import { Component, signal } from "@angular/core";

@Component({
  selector: "study-pair",
  imports: [JsyPlayer, JsyProgrammeQueue],
  templateUrl: "./study-pair.component.html",
})
export class StudyPair {
  readonly films: readonly (JsyVideoSource & { poster: string })[] = [
    {
      id: "north",
      revision: "1",
      title: "Two equal peaks",
      duration: 12,
      width: 960,
      height: 540,
      src: "films/north-basin.webm",
      poster: "films/north-basin.png",
      captions: { language: "en", label: "English" },
      cues: [
        { seconds: 0, text: "The water rises." },
        { seconds: 3, text: "[Chime] The tide peaks, then falls." },
        { seconds: 6, text: "The water rises again." },
        { seconds: 9, text: "[Chime] The two peaks are level." },
      ],
    },
    {
      id: "quay",
      revision: "1",
      title: "Uneven peaks",
      duration: 16,
      width: 960,
      height: 540,
      src: "films/south-quay.webm",
      poster: "films/south-quay.png",
      captions: { language: "en", label: "English" },
      cues: [
        { seconds: 0, text: "The water dips and rises." },
        { seconds: 4, text: "[Chime] The first crest is low." },
        { seconds: 8, text: "The water drops, then climbs." },
        { seconds: 13, text: "[Higher chime] The second crest is higher." },
      ],
    },
  ];
  readonly entries = this.films.map((film) => ({
    id: film.id,
    title: film.title,
    poster: film.poster,
    duration: film.duration,
    href: film.src,
  }));
  readonly active = signal(this.films[0]);
  readonly labels: JsyQueueLabels = {
    title: "Compare the crests",
    chapters: "Chapters",
    findCurrent: "Find current",
    position: (at, total) => `Film ${at} of ${total}`,
  };
  readonly controls: JsyPlayerLabels = {
    loading: "Loading…",
    ready: "Ready",
    playing: "Playing",
    paused: "Paused",
    ended: "Finished",
    blocked: "Playback did not start. Choose Play to try again.",
    failed: "Video unavailable",
    enable: "Load preview",
    play: "Play",
    retry: "Retry video",
    download: "Download video",
    transcript: "Transcript",
    seek: (time) => `Seek to ${time}`,
    noCaptions: "Captions unavailable. Read the transcript below.",
  };

  choose(selection: JsyProgrammeSelection, player: JsyPlayer) {
    const film = this.films.find((item) => item.id === selection.id);
    if (!film) return;
    if (film === this.active()) player.seek(0);
    else {
      this.active.set(film);
      player.focus();
    }
  }
}
