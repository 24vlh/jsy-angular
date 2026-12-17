export interface JsyVideoCue {
  readonly seconds: number;
  readonly text: string;
}

export interface JsyVideoSource {
  readonly id: string;
  readonly revision: string;
  readonly src: string;
  readonly title: string;
  readonly description?: string;
  readonly duration: number;
  readonly width: number;
  readonly height: number;
  readonly poster?: string;
  readonly captions: { readonly language: string; readonly label: string; readonly src?: string };
  readonly cues: readonly JsyVideoCue[];
}

export type JsyPlaybackState =
  "idle" | "loading" | "ready" | "playing" | "paused" | "ended" | "failed" | "blocked";

export interface JsyPlaybackTime {
  readonly id: string;
  readonly revision: string;
  readonly seconds: number;
}

export interface JsyPlaybackFailure {
  readonly id: string;
  readonly revision: string;
  readonly stage: "load" | "playback" | "captions" | "start";
  readonly seconds: number | null;
}

export interface JsyPlayerLabels {
  readonly loading: string;
  readonly ready: string;
  readonly playing: string;
  readonly paused: string;
  readonly ended: string;
  readonly blocked: string;
  readonly failed: string;
  readonly enable: string;
  readonly play: string;
  readonly retry: string;
  readonly download: string;
  readonly transcript: string;
  readonly seek: (time: string) => string;
  readonly noCaptions: string;
}

const pad = (value: number) => String(value).padStart(2, "0");

export function clock(seconds: number) {
  const ms = Math.round(seconds * 1000);
  const fraction = String(ms % 1000)
    .padStart(3, "0")
    .replace(/0+$/, "");
  const whole = Math.floor(ms / 1000);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor(whole / 60) % 60;
  const prefix = hours ? `${hours}:${pad(minutes)}` : String(minutes);
  return `${prefix}:${pad(whole % 60)}${fraction ? `.${fraction}` : ""}`;
}

function stamp(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}.${String(ms % 1000).padStart(3, "0")}`;
}

export function validTime(seconds: number | null): seconds is number {
  return seconds !== null && Number.isFinite(seconds) && seconds >= 0;
}

// One ordered timeline drives both the readable transcript and the default WebVTT track.
export function captionUrl(source: JsyVideoSource) {
  if (!source.id.trim() || !source.revision.trim() || !source.src.trim())
    throw new Error("Provide an ID, revision and video URL.");
  if (!(source.duration > 0 && Number.isFinite(source.duration)) || !source.cues.length)
    throw new Error("Provide a finite duration and transcript.");
  const lines = source.cues.map((cue, i) => {
    const start = Math.round(cue.seconds * 1000);
    const end = Math.round((source.cues[i + 1]?.seconds ?? source.duration) * 1000);
    if (
      !validTime(cue.seconds) ||
      start >= end ||
      end > Math.round(source.duration * 1000) ||
      !cue.text.trim()
    )
      throw new Error("Use increasing transcript times within the video and non-empty text.");
    const text = cue.text
      .trim()
      .replace(/\s+/gu, " ")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
    // Some native players show both cues when paused exactly at a shared boundary.
    const stop = i + 1 < source.cues.length && end - start > 1 ? end - 1 : end;
    return `${stamp(start)} --> ${stamp(stop)} line:48%\n${text}`;
  });
  const blankLine = String.fromCharCode(10, 10);
  const track = ["WEBVTT", ...lines].join(blankLine);
  return source.captions.src ?? `data:text/vtt;charset=utf-8,${encodeURIComponent(`${track}\n`)}`;
}
