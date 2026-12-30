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

/** The view that holds each destination. A top link may also appear in its own tree. */
export function developerIndex<Id extends string>(views: readonly JsyDeveloperView<Id>[]) {
  const index = new Map<Id, JsyDeveloperView<Id>>();
  for (const view of views) index.set(view.id, view);
  for (const view of views)
    for (const { links } of view.groups ?? [])
      for (const { id } of links) if (!index.has(id)) index.set(id, view);
  return index;
}

/** A mistake in the views of the application, such as one destination in two places. */
export function developerProblem(views: readonly JsyDeveloperView[]) {
  const tops = views.map(({ id }) => id);
  const unique = (ids: readonly string[]) =>
    ids.every((id) => id.trim()) && new Set(ids).size === ids.length;
  if (!unique(tops)) return "Give each view its own ID.";
  const inTrees: string[] = [];
  for (const { id, href, groups = [] } of views) {
    if (!unique(groups.map((group) => group.id))) return `Give each group of ${id} its own ID.`;
    for (const link of groups.flatMap((group) => group.links)) {
      if (link.id !== id && tops.includes(link.id))
        return `${link.id} is a view and also in ${id}.`;
      if (link.id === id && link.href !== href) return `${id} has two addresses.`;
      inTrees.push(link.id);
    }
  }
  return unique(inTrees) ? null : "A destination belongs to one group in one view.";
}
