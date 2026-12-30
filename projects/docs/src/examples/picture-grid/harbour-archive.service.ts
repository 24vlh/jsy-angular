import { JsySelection } from "@24vlh/jsy-angular";
import type { JsyGridPicture, JsyGridSize } from "@24vlh/jsy-angular/media";
import { computed, Injectable, signal } from "@angular/core";

const SUBJECTS = [
  { name: "Lighthouse", shape: "M36 12h8l4 34H32z", colour: "#dc583f" },
  { name: "Sailboat", shape: "M41 8v32h18zM38 14v26H22zM20 43h42l-6 8H26z", colour: "#fff1d2" },
  { name: "Crane", shape: "M30 50V12h34v5H36v33zM58 17h2v14h-2z", colour: "#f0b429" },
  { name: "Ferry", shape: "M12 40h56l-6 11H18zM24 28h30v10H24zM42 18h6v8h-6z", colour: "#ffffff" },
];
const PLACES = ["North basin", "South quay", "Outer pier", "Western inlet"];
const SKIES = ["#1f3562", "#2f7f9c", "#965178", "#3c6e57", "#7a5a34"];

const drawn = (subject: (typeof SUBJECTS)[number], sky: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 80 60"><path fill="${sky}" d="M0 0h80v60H0z"/><path fill="#10293f" d="M0 46h80v14H0z"/><path fill="${subject.colour}" d="${subject.shape}"/></svg>`,
  )}`;

// Three days, each with every subject at every place in every light.
const PICTURES: readonly JsyGridPicture[] = [4, 5, 6].flatMap((day) =>
  PLACES.flatMap((place) =>
    SKIES.flatMap((sky, hour) =>
      SUBJECTS.map((subject, index) => {
        const film = index === 3 && hour === 0;
        return {
          id: `${day}-${place}-${hour}-${subject.name}`,
          title: `${subject.name} at ${place}`,
          alt: `A ${subject.name.toLowerCase()} against the sky`,
          src: drawn(subject, sky),
          detail: `${film ? "Film" : "Picture"} · ${day} March, ${8 + 3 * hour}:00`,
          // A film opens on its own page. The way back leads to the same place in the archive.
          ...(film && { href: "/video", seconds: 47 }),
        };
      }),
    ),
  ),
);

/** Lives as long as the application, so the place and the choice are there after a return. */
@Injectable({ providedIn: "root" })
export class HarbourArchive {
  readonly search = signal("");
  readonly size = signal<JsyGridSize>("standard");
  readonly chosen = signal(JsySelection.none);
  readonly place = signal<string | null>(null);
  readonly pictures = computed(() => {
    const words = this.search().toLowerCase().split(/\s+/);
    return PICTURES.filter(({ title }) =>
      words.every((word) => title.toLowerCase().includes(word)),
    );
  });

  resize(size: string | null) {
    this.size.set(size as JsyGridSize);
  }
}
