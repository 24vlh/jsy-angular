import type { JsyPlaybackFailure, JsyVideoSource } from "@24vlh/jsy-angular/media";
import { computed, Injectable, signal } from "@angular/core";

const films: readonly JsyVideoSource[] = [
  {
    id: "pier",
    revision: "1",
    title: "One broad crest",
    src: "films/outer-pier.webm",
    poster: "films/outer-pier.png",
    description: "Follow the marker as it rounds the top of the curve.",
    width: 960,
    height: 540,
    duration: 14,
    captions: { language: "en", label: "English" },
    cues: [
      { seconds: 0, text: "The water rises throughout the morning." },
      { seconds: 4, text: "The slope begins to flatten." },
      { seconds: 7, text: "[Chime] The tide peaks at midday." },
      { seconds: 10, text: "The water falls faster towards midnight." },
    ],
  },
  {
    id: "quay",
    revision: "1",
    title: "Uneven peaks",
    src: "films/south-quay.webm",
    poster: "films/south-quay.png",
    description: "Compare the two crests and listen for the higher note.",
    width: 960,
    height: 540,
    duration: 16,
    captions: { language: "en", label: "English" },
    cues: [
      { seconds: 0, text: "The line dips before it starts rising." },
      { seconds: 4, text: "[Chime] A low crest marks the morning tide." },
      { seconds: 8, text: "The water drops below its starting level." },
      { seconds: 11, text: "The climb becomes steeper." },
      { seconds: 13, text: "[Higher chime] The second peak is taller." },
    ],
  },
];

@Injectable()
export class TideStudioService {
  readonly selection = signal(films[0]);
  readonly interrupted = signal(false);
  readonly report = signal("");
  readonly source = computed(() => {
    const film = this.selection();
    // An invalid local stream exercises the browser's real media error path.
    return this.interrupted() ? { ...film, src: "data:video/webm;base64,AA==" } : film;
  });

  choose(id: string) {
    const film = films.find((item) => item.id === id);
    if (!film) return;
    this.interrupted.set(false);
    this.report.set("");
    this.selection.set(film);
  }

  failure(event: JsyPlaybackFailure) {
    const film = this.selection();
    if (film.id !== event.id || film.revision !== event.revision) return;
    if (event.stage === "load" || event.stage === "playback") {
      this.report.set(
        event.seconds === null
          ? "The first frame did not load. Retry to start from the beginning."
          : `Retry to return to ${event.seconds.toFixed(1)} seconds. Playback will stay paused.`,
      );
    }
  }

  reconnect(id: string) {
    if (this.selection().id !== id) return;
    this.interrupted.set(false);
    this.report.set("");
  }
}
