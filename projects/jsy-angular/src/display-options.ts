/** Settings of JSY CSS. An application offers the ones it wants. "custom" is its own pair of colours. */
export const JSY_DISPLAY_OPTIONS = {
  appearance: ["light", "dark", "contrast", "system"],
  theme: ["rust", "blue", "green", "teal", "indigo", "violet", "slate", "custom"],
  density: ["regular", "compact"],
  scale: ["100", "125", "150", "200"],
  motion: ["system", "reduce"],
} as const;

export type JsyDisplaySettings = {
  readonly [Key in keyof typeof JSY_DISPLAY_OPTIONS]: (typeof JSY_DISPLAY_OPTIONS)[Key][number];
};

export type JsyDisplayChoice = Partial<JsyDisplaySettings>;

/** Keep only settings that this version knows. A store may hold anything. */
export function readDisplayChoice(text: string | null): JsyDisplayChoice {
  if (!text) return {};
  let stored: unknown;
  try {
    stored = JSON.parse(text);
  } catch {
    return {};
  }
  if (typeof stored !== "object" || stored === null) return {};
  const values = stored as Record<string, unknown>;
  return Object.fromEntries(
    Object.entries(JSY_DISPLAY_OPTIONS)
      .filter(([name, options]) => (options as readonly unknown[]).includes(values[name]))
      .map(([name]) => [name, values[name]]),
  ) as JsyDisplayChoice;
}
