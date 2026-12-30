import { tellDeveloper } from "./problem";

/**
 * Lists come from servers. A row without an ID, with the ID of an earlier row or without
 * something the control needs is left out, so the rest still shows.
 */
export function usableRows<Row extends { readonly id: string }>(
  part: string,
  rows: readonly Row[],
  usable: (row: Row) => boolean = () => true,
): readonly Row[] {
  const ids = new Set<string>();
  const kept = rows.filter((row) => {
    if (!row.id?.trim() || ids.has(row.id) || !usable(row)) return false;
    ids.add(row.id);
    return true;
  });
  if (kept.length === rows.length) return rows;
  tellDeveloper(
    `JSY ${part}: ${rows.length - kept.length} of ${rows.length} rows are incomplete or repeat an ID. They are left out.`,
  );
  return kept;
}
