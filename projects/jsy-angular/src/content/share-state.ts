export interface JsyShareDestination {
  readonly id: string;
  readonly label: string;
  readonly title: string;
  readonly address: string;
  readonly canCopy?: boolean;
  readonly canShare?: boolean;
}

export interface JsyShareSnapshot {
  readonly resourceId: string;
  readonly scope: string;
  readonly title: string;
  readonly address: string;
}

export interface JsyLinkCopyRequest extends JsyShareSnapshot {
  readonly complete: (result: "copied" | "denied") => void;
}

export interface JsyShareRequest extends JsyShareSnapshot {
  readonly complete: (result: "handedOff" | "cancelled" | "failed") => void;
}

export function shareIndex(destinations: readonly JsyShareDestination[]) {
  const index = new Map<string, JsyShareDestination>();
  for (const item of destinations) {
    if (!item.id || /\s/.test(item.id) || index.has(item.id))
      throw new Error("Expected unique sharing scope IDs without whitespace.");
    index.set(item.id, item);
  }
  return index;
}

// A text input strips line breaks. Never dispatch a value different from the one reviewed.
export function shareSnapshot(
  resourceId: string,
  item: JsyShareDestination | undefined,
): JsyShareSnapshot | null {
  if (!resourceId.trim() || !item?.address.trim() || /\r|\n/.test(item.address)) return null;
  return Object.freeze({ resourceId, scope: item.id, title: item.title, address: item.address });
}
