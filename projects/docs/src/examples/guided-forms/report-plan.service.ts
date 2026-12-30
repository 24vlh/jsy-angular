import { Injectable, signal } from "@angular/core";
export type Plan = { name: string; destination: string; folder: string; extras: string[] };

export const sample = JSON.stringify(
  {
    version: 1,
    name: "Sunrise survey",
    destination: "Team folder",
    folder: "North desk",
    extras: [],
  },
  null,
  2,
);

/** @returns {Plan} */
export function newDraft(): Plan {
  return { name: "", destination: "Team folder", folder: "", extras: ["Map"] };
}

/** Freeze the choices that apply to this destination at review time.
 * @param {Plan} draft
 */
export function snapshot(draft: Plan) {
  const plan = {
    ...draft,
    name: draft.name.trim(),
    extras: [...draft.extras],
    folder: draft.destination === "Team folder" ? draft.folder : "",
  };
  return { plan, summary: describe(plan) };
}

function describe(plan: Plan) {
  const target =
    plan.destination === "Team folder" ? `Team folder · ${plan.folder}` : "This device";
  return `${plan.name.trim()} · ${target} · ${plan.extras.join(", ") || "No extras"}`;
}

/** Validate the whole replacement before touching the current draft.
 * @param {string} source
 * @returns {Plan}
 */
export function readPlan(source: string): Plan {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(source);
  } catch {
    throw new Error("Check the JSON syntax.");
  }
  if (data?.version !== 1) throw new Error("Use a version 1 plan.");
  const { name, destination, folder, extras } = data;
  if (typeof name !== "string" || !name.trim() || name.length > 60)
    throw new Error("Use a report name of up to 60 characters.");
  if (destination !== "Team folder" && destination !== "This device")
    throw new Error("Choose Team folder or This device.");
  if (
    typeof folder !== "string" ||
    (destination === "Team folder" ? !["North desk", "South desk"].includes(folder) : folder !== "")
  )
    throw new Error(
      "Choose North desk or South desk for a team folder. Use an empty folder for this device.",
    );
  if (
    !Array.isArray(extras) ||
    new Set(extras).size !== extras.length ||
    extras.some((item) => item !== "Map" && item !== "Chart")
  )
    throw new Error("List Map or Chart once each, or use an empty list.");
  if (Object.keys(data).length !== 5) throw new Error("Remove unsupported fields.");
  return {
    name,
    destination,
    folder,
    extras: ["Map", "Chart"].filter((item) => extras.includes(item)),
  };
}

@Injectable()
export class ReportPlanService {
  readonly draft = signal(newDraft());
  readonly saved = signal<ReturnType<typeof snapshot> | null>(null);
  readonly sample = sample;
  read = readPlan;
  snapshot = snapshot;
}
