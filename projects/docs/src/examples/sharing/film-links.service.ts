import type {
  JsyLinkCopyRequest,
  JsyShareDestination,
  JsyShareRequest,
} from "@24vlh/jsy-angular/content";
import { afterNextRender, computed, Injectable, signal } from "@angular/core";

@Injectable()
export class FilmLinksService {
  readonly seconds = signal(84);
  readonly scope = signal("article");
  readonly device = signal(false);
  readonly time = computed(() => {
    const value = this.seconds();
    return [Math.floor(value / 60), value % 60].map((n) => String(n).padStart(2, "0")).join(":");
  });

  private readonly programme = "https://example.org/watch/crossing";
  readonly links = computed<readonly JsyShareDestination[]>(() => {
    const canShare = this.device();
    return [
      {
        id: "article",
        label: "Article",
        title: "Building the coastal railway",
        address: "https://example.org/notes/railway",
        canShare,
      },
      {
        id: "programme",
        label: "Programme",
        title: "The last crossing",
        address: this.programme,
        canShare,
      },
      {
        id: "moment",
        label: `At ${this.time()}`,
        title: `The last crossing · ${this.time()}`,
        address: `${this.programme}?t=${this.seconds()}`,
        canShare,
      },
    ];
  });

  constructor() {
    afterNextRender(() => this.device.set(typeof navigator.share === "function"));
  }

  seek(seconds: number) {
    this.seconds.set(seconds);
    this.scope.set("moment");
  }

  async copy(request: JsyLinkCopyRequest) {
    try {
      await navigator.clipboard.writeText(request.address);
      request.complete("copied");
    } catch {
      request.complete("denied");
    }
  }

  async share(request: JsyShareRequest) {
    const data = { url: request.address, title: request.title };
    try {
      if (navigator.canShare && !navigator.canShare(data)) {
        request.complete("failed");
        return;
      }
      await navigator.share(data);
      request.complete("handedOff");
    } catch (error) {
      request.complete(
        error instanceof DOMException && error.name === "AbortError" ? "cancelled" : "failed",
      );
    }
  }
}
