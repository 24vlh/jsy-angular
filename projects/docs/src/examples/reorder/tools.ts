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
    icon: "sidebar",
  },
  {
    id: "records",
    label: "Readings",
    detail: "Sort and filter stations",
    icon: "grid",
  },
  {
    id: "files",
    label: "Files",
    detail: "Choose attachments",
    icon: "folderUpload",
  },
  {
    id: "start",
    label: "Guide",
    detail: "Get started",
    icon: "file",
  },
] as const;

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
