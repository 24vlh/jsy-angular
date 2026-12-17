import type {
  JsyOrderProposal,
  JsyOrderSnapshot,
  JsyReorderLabels,
} from "@24vlh/jsy-angular/operations";

// The example owns the available destinations and the rule that Guide stays last.
const tools = [
  {
    id: "workspace",
    label: "Workspace",
    detail: "Inspect a reading",
    icon: "M3 4h18v16H3zM11 4v16M7 10l-2 2 2 2m9-4 2 2-2 2",
  },
  {
    id: "records",
    label: "Readings",
    detail: "Sort and filter stations",
    icon: "M3 4h18v16H3zM3 9h18M3 14h9M10 9v11M16 12v5m-2-2 2 2 2-2",
  },
  {
    id: "files",
    label: "Files",
    detail: "Choose attachments",
    icon: "M2 7V5a1 1 0 0 1 1-1h6l2 2h10a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7ZM2 9h20M12 17v-5m-2 2 2-2 2 2",
  },
  {
    id: "start",
    label: "Guide",
    detail: "Get started",
    icon: "M4 3h12l4 4v14H4zM15 3v6h5M8 13h8M8 17h5",
  },
];

export function tool(id: string) {
  const match = tools.find((item) => item.id === id);
  if (!match) throw new Error("Unknown tool");
  return match;
}

export const labels: JsyReorderLabels = {
  list: "Quick access",
  fixed: "Fixed",
  save: "Save order",
  cancel: "Cancel",
  item: (id) => tool(id).label,
  move: (id, direction) => `Move ${tool(id).label} ${direction}`,
  position: (id, position, total) => `${tool(id).label} moved to position ${position} of ${total}.`,
};

function snapshot(orderedIds: readonly string[], revision: number): JsyOrderSnapshot {
  return { orderedIds, revision, movableIds: orderedIds.filter((id) => id !== "start") };
}

export function initialOrder() {
  return snapshot(
    tools.map((tool) => tool.id),
    1,
  );
}

export function refresh(current: JsyOrderSnapshot) {
  const ids = current.orderedIds;
  const next = ids.includes("files")
    ? ids.filter((id) => id !== "files")
    : [...ids.slice(0, -1), "files", "start"];
  return snapshot(next, current.revision + 1);
}

export function accept(current: JsyOrderSnapshot, proposal: JsyOrderProposal) {
  const ids = proposal.orderedIds;
  if (
    current.revision !== proposal.revision ||
    ids.length !== current.orderedIds.length ||
    ids.at(-1) !== "start" ||
    new Set(ids).size !== ids.length ||
    !ids.every((id) => current.orderedIds.includes(id))
  )
    return null;
  return snapshot([...ids], current.revision + 1);
}
