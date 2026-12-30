import type { JsyLiveState } from "@24vlh/jsy-angular/people";
import { computed, Injectable, signal } from "@angular/core";

const MINUTE = 60_000;

/** Stands for your server. It alone knows when somebody really goes live. */
@Injectable()
export class ProgrammeService {
  readonly moments = ["planned", "soon", "live", "ended", "recording"] as const;
  readonly moment = signal<JsyLiveState>("planned");
  private readonly opened = Date.now();

  readonly watch = computed(() => {
    const minutes = { planned: 2880, soon: 9, live: -12, ended: -65, recording: -1440 };
    const start = this.opened + minutes[this.moment()] * MINUTE;
    const viewers = { planned: null, soon: 86, live: 214, ended: null, recording: null };
    return {
      state: this.moment(),
      start,
      end: start + 60 * MINUTE,
      viewers: viewers[this.moment()],
    };
  });

  readonly others = [
    {
      id: "ferry",
      title: "Ferry hour at Outer pier",
      picture: "films/outer-pier.png",
      begins: -20,
    },
    {
      id: "crane",
      title: "Breakfast with the crane",
      picture: "films/south-quay.png",
      begins: 900,
    },
    { id: "lamp", title: "The lamp and the fog", picture: "films/north-basin.png", begins: -4000 },
  ].map(({ begins, ...event }) => ({
    ...event,
    start: this.opened + begins * MINUTE,
    end: this.opened + (begins + 60) * MINUTE,
    state: event.id === "lamp" ? ("recording" as const) : null,
  }));
}
