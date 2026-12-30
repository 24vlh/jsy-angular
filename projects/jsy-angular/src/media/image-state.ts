import { usableRows } from "../rows";

export interface JsyImageItem {
  readonly id: string;
  readonly title: string;
  readonly alt: string;
  readonly src: string;
  readonly thumbnail?: string;
  /** Smaller files of the same picture. The full size always comes from "src". */
  readonly srcset?: string;
  /** How wide the picture appears on the page, such as "(width < 40rem) 100vw, 33vw". */
  readonly sizes?: string;
  readonly width?: number;
  readonly height?: number;
  readonly caption?: string;
  readonly credit?: string;
}

export type JsyImageIndicator = "cursor" | "hover" | "always";
export type JsyImageIcon = "arrows" | "magnifier";

export function usableImages(items: readonly JsyImageItem[]) {
  return usableRows("pictures", items, (image) => !!image.src?.trim());
}

export function imageSwipe(dx: number, dy: number, rtl: boolean) {
  if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy) * 1.5) return 0;
  return dx < 0 !== rtl ? 1 : -1;
}

export function imageOffset(size: number, viewport: number, position: string, rtl = false) {
  const value = Number.parseFloat(position);
  const fraction = position.endsWith("%") && Number.isFinite(value) ? value / 100 : 0.5;
  const overflow = Math.max(0, size - viewport);
  const offset = Math.max(0, Math.min(overflow, size * fraction - viewport / 2));
  return rtl ? offset - overflow : offset;
}
