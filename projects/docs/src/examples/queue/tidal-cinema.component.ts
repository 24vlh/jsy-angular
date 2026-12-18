import { JsyButton, JsyDialog, JsyIcon } from "@24vlh/jsy-angular";
import {
  JsyPlayer,
  type JsyPlayerLabels,
  JsyProgrammeQueue,
  type JsyProgrammeSelection,
  type JsyQueueLabels,
} from "@24vlh/jsy-angular/media";
import core from "@24vlh/jsy-css/icons/core.json";
import {
  afterNextRender,
  Component,
  DOCUMENT,
  type ElementRef,
  inject,
  signal,
  viewChild,
} from "@angular/core";
import { TidalCinemaService } from "./tidal-cinema.service";

@Component({
  selector: "tidal-cinema",
  imports: [JsyIcon, JsyButton, JsyDialog, JsyPlayer, JsyProgrammeQueue],
  providers: [TidalCinemaService],
  templateUrl: "./tidal-cinema.component.html",
  host: { "(window:hashchange)": "followLink()" },
})
export class TidalCinema {
  readonly icons = core;
  readonly studio = inject(TidalCinemaService);
  readonly opened = signal(false);
  private readonly page = inject(DOCUMENT);
  private readonly close = viewChild.required<ElementRef<HTMLButtonElement>>("close");
  private readonly body = viewChild.required<ElementRef<HTMLDivElement>>("body");
  private readonly poster = viewChild.required<ElementRef<HTMLAnchorElement>>("poster");

  readonly labels: JsyQueueLabels = {
    title: "Tide studies",
    chapters: "Chapters",
    findCurrent: "Find current",
    position: (at, total) => `${at} of ${total}`,
    paging: {
      earlier: "Load earlier film",
      later: "Load later film",
      cancel: "Cancel loading",
      loading: "Loading a film…",
      failed: "The film list could not be updated. You can keep watching.",
      retryEarlier: "Retry earlier film",
      retryLater: "Retry later film",
    },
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

  constructor() {
    afterNextRender(() => this.followLink());
  }

  followLink() {
    if (!this.studio.open(this.page.location.hash)) return;
    if (this.opened()) {
      this.body().nativeElement.scrollTop = 0;
      this.close().nativeElement.focus();
    } else this.poster().nativeElement.focus({ preventScroll: true });
    this.opened.set(true);
  }

  launch(event: MouseEvent) {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
      return;
    const link = event.currentTarget as HTMLAnchorElement;
    if (!this.studio.open(link.hash)) return;
    event.preventDefault();
    // Capture this occurrence, including a pointer click on a repeated destination.
    link.focus({ preventScroll: true });
    this.opened.set(true);
  }

  select(selection: JsyProgrammeSelection, player: JsyPlayer) {
    if (selection.id === this.studio.session().film.id) player.seek(selection.seconds);
    else {
      this.studio.select(selection);
      player.focus();
    }
  }
}
