import type { JsyShareDestination } from "@24vlh/jsy-angular/content";
import { computed, Injectable, signal } from "@angular/core";

const film = "https://example.org/watch/crossing";

@Injectable()
export class FilmLinksService {
  readonly seconds = signal(84);
  readonly scope = signal<string | null>("article");
  readonly time = computed(() => {
    const value = this.seconds();
    return [Math.floor(value / 60), value % 60].map((n) => String(n).padStart(2, "0")).join(":");
  });
  readonly links = computed<readonly JsyShareDestination[]>(() => [
    {
      id: "article",
      label: "Article",
      title: "Building the coastal railway",
      address: "https://example.org/notes/railway",
    },
    { id: "film", label: "Film", title: "The last crossing", address: film },
    {
      id: "moment",
      label: `At ${this.time()}`,
      title: `The last crossing · ${this.time()}`,
      address: `${film}?t=${this.seconds()}`,
    },
  ]);

  seek(seconds: number) {
    this.seconds.set(seconds);
    this.scope.set("moment");
  }
}
