import { effect, type OutputEmitterRef, type Signal, untracked } from "@angular/core";
import { durationParts } from "../amounts";

export type JsyPlaybackState =
  "idle" | "loading" | "ready" | "playing" | "paused" | "ended" | "failed" | "blocked";

export interface JsyPlaybackTime {
  readonly id: string;
  readonly revision: string;
  readonly seconds: number;
}

/** What a transcript, chapters and a playlist need from a player, whether it plays a file or an outside film. */
export interface JsyPlayback {
  /** The film it shows. Give the entry of a playlist the same ID. */
  readonly filmId: Signal<string | null>;
  /** The last confirmed position. Null before the first picture. */
  readonly seconds: Signal<number | null>;
  /** "idle" means that only the picture is there and nothing has been loaded. */
  readonly playbackState: Signal<JsyPlaybackState>;
  play(): void;
  pause(): void;
  /** Before the film is loaded this sets where it will start. */
  seek(seconds: number): void;
  focus(): void;
}

export function validTime(seconds: number | null | undefined): seconds is number {
  return typeof seconds === "number" && Number.isFinite(seconds) && seconds >= 0;
}

const pad = (value: number) => String(value).padStart(2, "0");

/** 125.4 becomes "2:05". */
export function clock(seconds: number) {
  // A time such as 59.9999 comes from rounding in the browser and means 60.
  const whole = validTime(seconds) ? Math.floor(Math.round(seconds * 1000) / 1000) : 0;
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor(whole / 60) % 60;
  return `${hours ? `${hours}:${pad(minutes)}` : minutes}:${pad(whole % 60)}`;
}

/** 200 becomes "3 minutes 20 seconds" in the language of the page. */
export function spokenLength(seconds: number, locale: string) {
  return durationParts(seconds, locale).join(" ");
}

/** Tells the host about every change after the first state. */
export function reportStates(
  state: Signal<JsyPlaybackState>,
  changed: OutputEmitterRef<JsyPlaybackState>,
) {
  let last: JsyPlaybackState | undefined;
  effect(() => {
    const next = state();
    if (last && next !== last) untracked(() => changed.emit(next));
    last = next;
  });
}
