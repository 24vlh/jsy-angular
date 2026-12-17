import type {
  JsyProgrammeEntry,
  JsyProgrammeSelection,
  JsyQueueRequest,
  JsyVideoSource,
} from "@24vlh/jsy-angular/media";
import { computed, Injectable, signal } from "@angular/core";

const films: readonly (JsyVideoSource & { poster: string })[] = [
  {
    id: "north",
    revision: "1",
    title: "Two equal peaks",
    src: "films/north-basin.webm",
    poster: "films/north-basin.png",
    width: 960,
    height: 540,
    duration: 12,
    captions: { language: "en", label: "English" },
    cues: [
      { seconds: 0, text: "The water rises from its lowest point." },
      { seconds: 3, text: "[Chime] The morning tide reaches its crest." },
      { seconds: 6, text: "The tide falls and starts rising again." },
      { seconds: 9, text: "[Chime] The second crest matches the first." },
    ],
  },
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

const chapters = [
  [
    [0, "Daybreak"],
    [3, "First crest"],
    [9, "Second crest"],
  ],
  [
    [0, "Incoming tide"],
    [7, "Midday crest"],
    [10, "Ebb tide"],
  ],
  [
    [0, "Low water"],
    [4, "Morning crest"],
    [13, "Evening crest"],
  ],
] as const;

const episodes: readonly JsyProgrammeEntry[] = films.map((film, i) => ({
  id: film.id,
  title: film.title,
  duration: film.duration,
  poster: film.poster,
  href: `#tide-${film.id}-0`,
  chapters: chapters[i].map(([seconds, title]) => ({
    seconds,
    title,
    href: `#tide-${film.id}-${seconds}`,
  })),
}));

@Injectable()
export class TidalCinemaService {
  private sequence = 0;
  readonly session = signal({ windowId: "0", film: films[1], start: 0 });
  private readonly first = signal(1);
  private readonly last = signal(1);
  readonly entries = computed(() => episodes.slice(this.first(), this.last() + 1));
  readonly previous = computed(() => episodes[this.first() - 1]?.id ?? null);
  readonly next = computed(() => episodes[this.last() + 1]?.id ?? null);
  private failLater = true;

  open(hash: string) {
    // Resolve only published chapters. A URL cannot supply a media source.
    const index = episodes.findIndex((e) => e.chapters?.some((c) => c.href === hash));
    const chapter = episodes[index]?.chapters?.find((c) => c.href === hash);
    if (!chapter) return false;
    this.first.set(index);
    this.last.set(index);
    this.failLater = true;
    this.session.set({
      windowId: String(++this.sequence),
      film: films[index],
      start: chapter.seconds,
    });
    return true;
  }

  select(selection: JsyProgrammeSelection) {
    const film = films.find((item) => item.id === selection.id);
    if (!film) return;
    this.session.update((current) => ({ ...current, film, start: selection.seconds }));
  }

  extend(request: JsyQueueRequest) {
    // Simulate a cancellable page request. Only the first later page fails.
    const timer = setTimeout(() => {
      const before = request.edge === "before";
      if (!before && this.failLater) {
        if (request.finish("failed")) this.failLater = false;
        return;
      }
      if (!request.finish("loaded")) return;
      if (before) this.first.update((n) => n - 1);
      else this.last.update((n) => n + 1);
    }, 1400);
    request.signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
  }
}
