import { currentAmong } from "../current-page";

export interface JsySiteLink {
  readonly label: string;
  readonly href: string;
  /** One line that says what is there. */
  readonly detail?: string;
}

export interface JsySiteGroup {
  readonly label?: string;
  readonly links: readonly JsySiteLink[];
}

/** One picture beside the links of a submenu. It shows where there is room. */
export interface JsySiteFeature extends JsySiteLink {
  readonly picture: string;
  /** The part of the picture that stays visible, such as "25% center". */
  readonly position?: string;
}

/** One entry of the menu: a link, or a name with groups of links below it. */
export interface JsySiteSection {
  readonly label: string;
  readonly href?: string;
  readonly groups?: readonly JsySiteGroup[];
  readonly feature?: JsySiteFeature;
  /** Pages below this address belong to the section, also without a link here. */
  readonly within?: string;
}

/** The entry that leads to a page or stands closest above it. Null when there is none. */
export function currentEntry(sections: readonly JsySiteSection[], address: string) {
  return currentAmong(
    sections.flatMap(({ href, groups, feature, within }) => [
      ...(groups?.flatMap((group) => group.links.map((link) => link.href)) ?? [href]),
      feature?.href,
      within,
    ]),
    address,
  );
}

/** Whether the header makes room after a movement. A trembling finger changes nothing. */
export function headerAway(
  before: { readonly top: number; readonly away: boolean },
  top: number,
  height: number,
) {
  const now = Math.max(0, top);
  if (Math.abs(now - before.top) < 8) return before;
  return { top: now, away: now > before.top && now > height };
}
