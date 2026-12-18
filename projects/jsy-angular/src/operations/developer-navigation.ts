import type { JsyIconData } from "../icon";

/** A stable application ID, its destination and an optional icon from a CSS group. */
export interface JsyDeveloperLink<Id extends string = string> {
  readonly id: Id;
  readonly label: string;
  readonly href: string;
  readonly icon?: JsyIconData;
}

export interface JsyDeveloperGroup<Id extends string = string> {
  readonly id: string;
  readonly label: string;
  readonly links: readonly JsyDeveloperLink<Id>[];
  readonly current?: "page" | "step";
}

export interface JsyDeveloperView<Id extends string = string> extends JsyDeveloperLink<Id> {
  readonly badge?: string;
  readonly groups?: readonly JsyDeveloperGroup<Id>[];
}

/** A top link may also appear in its own tree, with a more specific label. */
export function developerIndex<Id extends string>(views: readonly JsyDeveloperView<Id>[]) {
  const index = new Map<Id, JsyDeveloperView<Id>>();
  for (const view of views) {
    if (!view.id.trim() || index.has(view.id))
      throw new Error("Expected unique developer view IDs.");
    index.set(view.id, view);
    const groups = new Set<string>();
    const links = new Set<Id>();
    for (const group of view.groups ?? []) {
      if (!group.id.trim() || groups.has(group.id))
        throw new Error("Expected unique group IDs within a view.");
      groups.add(group.id);
      for (const link of group.links) {
        if (!link.id.trim() || links.has(link.id) || (link.id !== view.id && index.has(link.id))) {
          throw new Error("A destination must belong to one group in one view.");
        }
        if (link.id === view.id && link.href !== view.href)
          throw new Error("Conflicting URLs for the same destination.");
        links.add(link.id);
        index.set(link.id, view);
      }
    }
  }
  return index;
}
