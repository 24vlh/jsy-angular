export interface JsyImageItem {
  readonly id: string;
  readonly title: string;
  readonly alt: string;
  readonly src: string;
  readonly thumbnail?: string;
  readonly width?: number;
  readonly height?: number;
  readonly caption?: string;
  readonly credit?: string;
}

export type JsyImageIndicator = "cursor" | "hover" | "always";
export type JsyImageIcon = "arrows" | "magnifier";

export interface JsyImageLabels {
  readonly title: string;
  readonly enlarge: (title: string) => string;
  readonly position: (number: number, total: number) => string;
  readonly previous: string;
  readonly next: string;
  readonly close: string;
  readonly detail: string;
  readonly fit: string;
  readonly loading: string;
  readonly unavailable: string;
  readonly retry: string;
}

export function imageIndex(items: readonly JsyImageItem[]) {
  const index = new Map<string, number>();
  for (const [i, image] of items.entries()) {
    if (!image.id.trim() || index.has(image.id))
      throw new Error("Image IDs must be unique and non-empty.");
    index.set(image.id, i);
  }
  return index;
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
