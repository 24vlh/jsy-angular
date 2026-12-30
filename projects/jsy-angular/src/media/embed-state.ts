import { type JsyPlaybackState, validTime } from "./playback";

export interface JsyEmbedFilm {
  readonly id: string;
  readonly title: string;
  /** The page of the film on the other site. It opens without a script too. */
  readonly href: string;
  /** A picture from your own address. One from the other site would tell it who reads this page. */
  readonly poster?: string;
  /** In seconds. */
  readonly duration?: number;
}

export interface JsyEmbedStart {
  /** The press on the picture also starts the film. A stored consent only loads the player. */
  readonly play: boolean;
  readonly seconds: number;
  /** The address of this page, such as "https://example.org". */
  readonly origin: string;
  readonly locale: string;
}

export interface JsyEmbedReport {
  /** "missing" means that the film is gone. "failed" means that the site does not play it here. */
  readonly state?: Exclude<JsyPlaybackState, "idle" | "blocked"> | "missing";
  readonly seconds?: number;
}

export type JsyEmbedCommand = "play" | "pause" | "seek";

/** Translates between this library and the player of one site. */
export interface JsyEmbedAdapter {
  /** The name that people know, such as "YouTube". */
  readonly site: string;
  /** The address of the player, or null when the link leads to something else. */
  player(href: string, start: JsyEmbedStart): string | null;
  /** Messages that ask the player to report. They are repeated until it answers. */
  readonly greeting?: readonly unknown[];
  /** Without it the player counts as ready as soon as its page has loaded. */
  read?(message: unknown): JsyEmbedReport | null;
  command?(name: JsyEmbedCommand, seconds: number): unknown;
}

const YOUTUBE = /^(?:(?:www|m|music)\.)?youtube(?:-nocookie)?\.com$/;

export function youtubeId(href: string) {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  const [first, second] = url.pathname.split("/").filter(Boolean);
  let id: string | null | undefined;
  if (url.hostname === "youtu.be") id = first;
  else if (YOUTUBE.test(url.hostname)) {
    if (first === "watch") id = url.searchParams.get("v");
    else if (/^(?:embed|shorts|live|v)$/.test(first ?? "")) id = second;
  }
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}

const youtubeCall = (func: string, args: readonly unknown[] = []) =>
  JSON.stringify({ event: "command", func, args, id: 1, channel: "widget" });

const youtubeStates: Readonly<Record<number, JsyEmbedReport["state"]>> = {
  [-1]: "ready",
  0: "ended",
  1: "playing",
  2: "paused",
  3: "loading",
  5: "ready",
};

/** A film can be removed, or its owner can keep it from other sites. */
const youtubeError = (code: unknown): JsyEmbedReport => ({
  state: code === 2 || code === 100 ? "missing" : "failed",
});

/**
 * The messages are those of YouTube's own script for this player. That script is not loaded,
 * so the page needs no permission for foreign code.
 */
export const youtubeFilms: JsyEmbedAdapter = {
  site: "YouTube",
  player(href, { play, seconds, origin, locale }) {
    const id = youtubeId(href);
    if (!id) return null;
    const url = new URL(`https://www.youtube-nocookie.com/embed/${id}`);
    url.search = new URLSearchParams({
      enablejsapi: "1",
      origin,
      playsinline: "1",
      rel: "0",
      hl: locale,
      ...(play && { autoplay: "1" }),
      ...(seconds >= 1 && { start: String(Math.floor(seconds)) }),
    }).toString();
    return url.href;
  },
  greeting: [
    JSON.stringify({ event: "listening", id: 1, channel: "widget" }),
    youtubeCall("addEventListener", ["onStateChange"]),
    youtubeCall("addEventListener", ["onError"]),
  ],
  read(message) {
    let data: { event?: unknown; info?: unknown };
    try {
      data = typeof message === "string" ? JSON.parse(message) : null;
    } catch {
      return null;
    }
    if (!data || typeof data !== "object") return null;
    const { event, info } = data;
    if (event === "onReady") return { state: "ready" };
    if (event === "onError") return youtubeError(info);
    if (event === "onStateChange") return { state: youtubeStates[info as number] };
    if (event !== "initialDelivery" && event !== "infoDelivery") return null;
    const { playerState, currentTime } = (info ?? {}) as Record<string, unknown>;
    return {
      state: youtubeStates[playerState as number],
      seconds: validTime(currentTime as number) ? (currentTime as number) : undefined,
    };
  },
  command(name, seconds) {
    if (name === "seek") return youtubeCall("seekTo", [seconds, true]);
    return youtubeCall(name === "play" ? "playVideo" : "pauseVideo");
  },
};

/** Only a secure address, or a page of this site. */
export function playerAddress(address: string | null, page: string) {
  if (!address) return null;
  try {
    const url = new URL(address, page);
    return url.protocol === "https:" || url.origin === new URL(page).origin ? url : null;
  } catch {
    return null;
  }
}
