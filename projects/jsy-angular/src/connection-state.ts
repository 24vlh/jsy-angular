export interface JsyRetryPlan {
  /** Milliseconds before the first repetition. It doubles each time. */
  readonly first?: number;
  readonly longest?: number;
  readonly attempts?: number;
}

/** The pause before the next attempt, or null when there is none left. */
export function retryDelay(
  failures: number,
  { first = 2000, longest = 60_000, attempts = Number.POSITIVE_INFINITY }: JsyRetryPlan = {},
) {
  if (failures < 1 || failures >= attempts) return null;
  return Math.min(longest, first * 2 ** Math.min(failures - 1, 30));
}
