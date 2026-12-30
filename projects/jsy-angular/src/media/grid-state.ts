import type { JsyImageItem } from "./image-state";

/** The same record as in JsyImageViewer, so one list serves both. A film gives its still as "src". */
export interface JsyGridPicture extends JsyImageItem {
  /** Where it opens, also in a new tab. By default the picture itself. A film needs it. */
  readonly href?: string;
  /** Such as "Picture · 1.2 MB". Not shown in the small size. */
  readonly detail?: string;
  /** How long a film takes. */
  readonly seconds?: number;
}

export type JsyGridSize = "small" | "standard" | "large";

export interface JsyGridOpening {
  readonly picture: JsyGridPicture;
  /** Call preventDefault() to open the picture yourself. Otherwise its address opens. */
  readonly event: MouseEvent;
}

/** Where a key leads in a grid that fills its rows one after the other. Null for any other key. */
export function tileAfter(
  key: string,
  { at, columns, count, rtl }: { at: number; columns: number; count: number; rtl: boolean },
): number | null {
  const last = count - 1;
  const row = (index: number) => Math.floor(index / columns);
  const forward = rtl ? -1 : 1;
  const wanted = {
    ArrowRight: at + forward,
    ArrowLeft: at - forward,
    // The last row may be short. Its last picture stands for the missing ones.
    ArrowDown: row(at) < row(last) ? Math.min(at + columns, last) : at,
    ArrowUp: at - columns < 0 ? at : at - columns,
    Home: 0,
    End: last,
  }[key];
  return wanted === undefined ? null : Math.min(Math.max(wanted, 0), last);
}
