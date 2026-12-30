import { type JsyPlaybackTime, validTime } from "./playback";

export interface JsyVideoCue {
  readonly seconds: number;
  readonly text: string;
}

export interface JsyVideoFile {
  readonly src: string;
  /** Such as "video/webm" or "application/vnd.apple.mpegurl". */
  readonly type?: string;
}

export interface JsyVideoTrack {
  readonly src: string;
  readonly language: string;
  /** The name in the menu of the player, such as "Deutsch". */
  readonly label: string;
  readonly kind?: "captions" | "subtitles" | "descriptions";
}

export interface JsyVideoSource extends JsyVideoFile {
  readonly id: string;
  /** Change it when the cut or the timing changes. The film then starts from the beginning. */
  readonly revision?: string;
  readonly title: string;
  readonly description?: string;
  /** Better formats than "src". The browser takes the first one that it can play. */
  readonly sources?: readonly JsyVideoFile[];
  /** A broadcast that runs now. It has no length and no place to return to. */
  readonly live?: boolean;
  /** In seconds. The player finds it out by itself after loading. */
  readonly duration?: number;
  readonly width?: number;
  readonly height?: number;
  readonly poster?: string;
  /** Needed when captions come from another domain. */
  readonly crossOrigin?: "anonymous" | "use-credentials";
  readonly tracks?: readonly JsyVideoTrack[];
  /** The spoken words. They give the transcript, and the captions when there is no track. */
  readonly cues?: readonly JsyVideoCue[];
  /** The language of the cues, such as "en". */
  readonly language?: string;
  /** The picture or the stream carries its captions itself. */
  readonly captioned?: boolean;
  /** Nobody speaks and no sound matters, so captions are not missing. */
  readonly wordless?: boolean;
}

export interface JsyPlaybackFailure extends Omit<JsyPlaybackTime, "seconds"> {
  readonly stage: "load" | "playback" | "captions" | "start";
  readonly seconds: number | null;
}

/** Every file to try, the best one first. */
export function videoFiles({ src, type, sources = [] }: JsyVideoSource): readonly JsyVideoFile[] {
  return [...sources.filter((file) => file.src), { src, type }];
}

const ms = (seconds: number) => Math.round(seconds * 1000);

/** In order and without lines that are empty, repeated or after the end. */
export function videoCues({ cues = [], duration }: JsyVideoSource): readonly JsyVideoCue[] {
  const end = validTime(duration) && duration > 0 ? ms(duration) : Number.POSITIVE_INFINITY;
  let last = -1;
  return cues
    .filter((cue) => validTime(cue.seconds) && !!cue.text?.trim())
    .sort((a, b) => a.seconds - b.seconds)
    .filter((cue) => {
      const start = ms(cue.seconds);
      if (start <= last || start >= end) return false;
      last = start;
      return true;
    });
}

function stamp(time: number) {
  const pad = (value: number, length = 2) => String(value).padStart(length, "0");
  const seconds = Math.floor(time / 1000);
  return `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}.${pad(time % 1000, 3)}`;
}

const escaped = (text: string) =>
  text
    .trim()
    .replace(/\s+/gu, " ")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

/** The transcript as a caption file, so nobody has to write the same words twice. */
export function captionFile(cues: readonly JsyVideoCue[], duration?: number) {
  const lines = cues.flatMap((cue, index) => {
    const start = ms(cue.seconds);
    const next = cues[index + 1];
    // Some players show both lines when they stop exactly where two of them meet.
    const end = next ? ms(next.seconds) - 1 : ms(duration ?? cue.seconds + 10);
    return [`${stamp(start)} --> ${stamp(Math.max(start + 1, end))}`, escaped(cue.text), ""];
  });
  const file = ["WEBVTT", "", ...lines].join(String.fromCharCode(10));
  return `data:text/vtt;charset=utf-8,${encodeURIComponent(file)}`;
}

function languageName(language: string, locale: string) {
  try {
    return new Intl.DisplayNames([locale], { type: "language" }).of(language) ?? language;
  } catch {
    return language;
  }
}

/** The tracks of the film. Without any, its spoken words become the captions. */
export function videoTracks(source: JsyVideoSource, locale: string): readonly JsyVideoTrack[] {
  const tracks = source.tracks?.filter((track) => track.src) ?? [];
  const cues = videoCues(source);
  if (tracks.length || !cues.length) return tracks;
  const language = source.language ?? locale;
  const src = captionFile(cues, source.duration);
  return [{ src, language, label: languageName(language, locale) }];
}

/** The line that is spoken at this moment. */
export function cueAt(cues: readonly JsyVideoCue[], seconds: number | null) {
  if (seconds === null) return null;
  return cues.filter((cue) => cue.seconds <= seconds).at(-1) ?? null;
}
