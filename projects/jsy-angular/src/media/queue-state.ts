export interface JsyProgrammeChapter {
  readonly title: string;
  readonly seconds: number;
  readonly href: string;
}

export interface JsyProgrammeEntry {
  readonly id: string;
  readonly title: string;
  readonly href: string;
  readonly poster: string;
  readonly duration: number;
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

export interface JsyQueueLabels {
  readonly title: string;
  readonly chapters: string;
  readonly findCurrent: string;
  readonly position: (index: number, total: number) => string;
  readonly paging?: {
    readonly earlier: string;
    readonly later: string;
    readonly loading: string;
    readonly failed: string;
    readonly retryEarlier: string;
    readonly retryLater: string;
    readonly cancel: string;
  };
}

export function programmeIndex(entries: readonly JsyProgrammeEntry[]) {
  const index = new Map<string, number>();
  entries.forEach((entry, i) => {
    if (!entry.id.trim() || index.has(entry.id))
      throw new Error("Provide unique, non-empty programme entry IDs.");
    if (
      !entry.title.trim() ||
      !entry.href.trim() ||
      !entry.poster.trim() ||
      !Number.isFinite(entry.duration) ||
      entry.duration <= 0
    )
      throw new Error("Provide a title, link, poster and positive duration for each entry.");
    let last = -1;
    for (const chapter of entry.chapters ?? []) {
      if (
        !chapter.title.trim() ||
        !chapter.href.trim() ||
        !Number.isFinite(chapter.seconds) ||
        chapter.seconds < 0 ||
        chapter.seconds >= entry.duration ||
        chapter.seconds <= last
      )
        throw new Error("Provide named chapter links in increasing time order within the film.");
      last = chapter.seconds;
    }
    index.set(entry.id, i);
  });
  return index;
}

export function currentChapter(chapters: readonly JsyProgrammeChapter[], seconds: number | null) {
  if (seconds === null || !Number.isFinite(seconds)) return -1;
  let start = 0;
  let end = chapters.length;
  while (start < end) {
    const mid = Math.floor((start + end) / 2);
    if (chapters[mid].seconds <= seconds) start = mid + 1;
    else end = mid;
  }
  return start - 1;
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
