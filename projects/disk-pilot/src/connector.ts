import type { Attempt, Receipt, Session } from "./recovery";

type Kind = "submit" | "interrupt" | "read" | "lookup" | "unrelated" | "release";
export type Problem = "interrupted" | "missing" | "unavailable" | "conflict";

export async function exchange(
  state: Session,
  attempt: Attempt,
  kind: Kind,
): Promise<{ status: "ok"; receipts: Receipt[] } | { status: Problem }> {
  try {
    const response = await fetch("/connector", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        kind,
        run: state.run,
        attempt: attempt.id,
        parent: attempt.parent ?? null,
        requests: attempt.rows.map((row) => row.request),
      }),
    });
    const data = await response.json();
    if (response.status === 409 || data.status === "conflict") return { status: "conflict" };
    if (!response.ok) return { status: "unavailable" };
    if (data.status === "missing" || data.status === "interrupted") return { status: data.status };
    if (
      (kind === "release" && data.status === "released") ||
      ((kind === "submit" || kind === "interrupt") && data.status === "accepted")
    )
      return { status: "ok", receipts: [] };
    if (
      data.status === "recorded" &&
      data.run === state.run &&
      data.attempt === attempt.id &&
      ["read", "lookup", "unrelated"].includes(kind) &&
      Array.isArray(data.receipts) &&
      data.receipts.length <= attempt.rows.length
    )
      return { status: "ok", receipts: data.receipts };
    return { status: "unavailable" };
  } catch {
    return { status: "unavailable" };
  }
}
