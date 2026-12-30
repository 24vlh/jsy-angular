import { codeIcon, imageIcon } from "@24vlh/jsy-css/icons/core.js";
import type { JsyIconData } from "../icon";
import type { JsyEditorTool } from "./writing-state";

const drawn = (d: string): JsyIconData => ({ d, solid: false, surface: "" });

/** The drawings of the plain example in JSY CSS, which has no icons of its own for them. */
export const TOOL_ICONS: Readonly<Record<JsyEditorTool, JsyIconData>> = {
  heading: drawn("M6 5v14M18 5v14M6 12h12"),
  bold: drawn("M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"),
  italic: drawn("M10 5h8M6 19h8M14 5l-4 14"),
  bullets: drawn("M9 6h12M9 12h12M9 18h12M4 6h.1M4 12h.1M4 18h.1"),
  numbers: drawn("M10 6h11M10 12h11M10 18h11M3 4.5 4.5 4v4.5M3 15.5q3-1.5 2.75.75L3 20h3"),
  quote: drawn("M4 5v14M9 8h12M9 12h12M9 16h7"),
  link: drawn("M10 14l4-4M7 11 5 13a4.25 4.25 0 0 0 6 6l3-3M17 13l2-2a4.25 4.25 0 0 0-6-6l-3 3"),
  picture: imageIcon,
  code: codeIcon,
};
