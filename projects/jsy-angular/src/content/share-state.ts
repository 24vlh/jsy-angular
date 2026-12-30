import { usableRows } from "../rows";

export interface JsyShareDestination {
  readonly id: string;
  /** The name of the choice, such as "This moment". */
  readonly label: string;
  readonly title: string;
  readonly address: string;
  readonly canCopy?: boolean;
  readonly canShare?: boolean;
}

/** What was copied or passed on. */
export interface JsyShared {
  readonly scope: string;
  readonly title: string;
  readonly address: string;
}

export function shareDestinations(
  destinations: readonly JsyShareDestination[],
  address: string,
  title: string,
): readonly JsyShareDestination[] {
  if (destinations.length || !address) return usableRows("sharing", destinations);
  return [{ id: "page", label: title, title, address }];
}

// A text input strips line breaks. Never pass on a value different from the one on screen.
export function shareable(item: JsyShareDestination | undefined): JsyShared | null {
  if (!item?.address?.trim() || /\r|\n/.test(item.address)) return null;
  return { scope: item.id, title: item.title, address: item.address };
}

export function sameShared(a: JsyShared | null, b: JsyShared | null) {
  return a?.scope === b?.scope && a?.title === b?.title && a?.address === b?.address;
}
