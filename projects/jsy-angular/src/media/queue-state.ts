import { usableRows } from "../rows";
import { validTime } from "./playback";

export interface JsyProgrammeChapter {
  readonly title: string;
  readonly seconds: number;
  readonly href: string;
}

export interface JsyProgrammeEntry {
  readonly id: string;
  readonly title: string;
  readonly href: string;
  readonly poster?: string;
  readonly duration?: number;
  readonly chapters?: readonly JsyProgrammeChapter[];
}

export interface JsyProgrammeSelection {
  readonly id: string;
  readonly seconds: number;
  readonly href: string;
}

export type JsyQueueEdge = "before" | "after";

export interface JsyQueueRequest {
  readonly programmeId: string;
  readonly windowId: string;
  readonly edge: JsyQueueEdge;
  readonly cursor: string;
  readonly signal: AbortSignal;
  /** Commit a response only if this call accepts its scope and attempt. */
  readonly finish: (outcome: "loaded" | "failed") => boolean;
}

export function programme(entries: readonly JsyProgrammeEntry[]) {
  return usableRows("queue", entries, (entry) => !!entry.title?.trim() && !!entry.href?.trim());
}

/** In order, and only those that lie inside the film. */
export function filmChapters(entry: JsyProgrammeEntry | null): readonly JsyProgrammeChapter[] {
  const end = entry?.duration ?? Number.POSITIVE_INFINITY;
  let last = -1;
  return (entry?.chapters ?? [])
    .filter((chapter) => validTime(chapter.seconds) && !!chapter.title?.trim() && !!chapter.href)
    .sort((a, b) => a.seconds - b.seconds)
    .filter((chapter) => {
      if (chapter.seconds <= last || chapter.seconds >= end) return false;
      last = chapter.seconds;
      return true;
    });
}

export function currentChapter(chapters: readonly JsyProgrammeChapter[], seconds: number | null) {
  if (!validTime(seconds)) return -1;
  return chapters.filter((chapter) => chapter.seconds <= seconds).length - 1;
}

export function sameQueue(
  request: JsyQueueRequest,
  programmeId: string,
  windowId: string,
  cursor: string | null,
) {
  return (
    request.programmeId === programmeId &&
    request.windowId === windowId &&
    request.cursor === cursor
  );
}
