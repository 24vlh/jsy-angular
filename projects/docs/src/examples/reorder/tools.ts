// The example owns the available destinations and the rule that Guide stays last.
export const tools = [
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

/** The check that a server makes. It returns null for an order it does not accept. */
export function accept(current: readonly string[], order: readonly string[]) {
  const same =
    order.length === current.length &&
    new Set(order).size === order.length &&
    order.every((id) => current.includes(id));
  return same && order.at(-1) === "start" ? [...order] : null;
}
