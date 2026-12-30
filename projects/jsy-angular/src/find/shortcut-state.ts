interface Keys {
  readonly mod: boolean;
  readonly alt: boolean;
  readonly shift: boolean;
  readonly key: string;
}

/** "Mod+K" is Ctrl+K, and Cmd+K on a Mac. */
function readShortcut(text: string): Keys {
  const parts = text.split("+").map((part) => part.trim());
  const key = parts.pop() ?? "";
  const has = (name: string) => parts.some((part) => part.toLowerCase() === name);
  return { mod: has("mod"), alt: has("alt"), shift: has("shift"), key };
}

const nameOf = (key: string) => (key.length === 1 ? key.toUpperCase() : key);

/** What stands on the keys. */
export function shortcutKeys(text: string, apple: boolean): readonly string[] {
  const { mod, alt, shift, key } = readShortcut(text);
  return [
    ...(mod ? [apple ? "⌘" : "Ctrl"] : []),
    ...(alt ? [apple ? "⌥" : "Alt"] : []),
    ...(shift ? [apple ? "⇧" : "Shift"] : []),
    nameOf(key),
  ];
}

/** For aria-keyshortcuts. */
export function shortcutAria(text: string, apple: boolean) {
  const { mod, alt, shift, key } = readShortcut(text);
  return [
    ...(mod ? [apple ? "Meta" : "Control"] : []),
    ...(alt ? ["Alt"] : []),
    ...(shift ? ["Shift"] : []),
    nameOf(key),
  ].join("+");
}

export function shortcutPressed(
  event: Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">,
  text: string,
  apple: boolean,
) {
  const { mod, alt, shift, key } = readShortcut(text);
  if (!key) return false;
  if (event.ctrlKey !== (mod && !apple) || event.metaKey !== (mod && apple)) return false;
  if (event.altKey !== alt || event.shiftKey !== shift) return false;
  if (event.key.toLowerCase() === key.toLowerCase()) return true;
  // Option and a letter write another sign on a Mac, and Shift and a digit do it everywhere.
  // Then the place of the key decides.
  if (shift && /^[0-9]$/.test(key)) return event.code === `Digit${key}`;
  return alt && event.code === `Key${key.toUpperCase()}`;
}

/** Without Ctrl or Cmd the keys write something, so they belong to a field. */
export function shortcutWrites(text: string, apple: boolean) {
  const { mod, alt } = readShortcut(text);
  return !mod && (!alt || apple);
}

export function isApple(view: Window | null) {
  return /mac|iphone|ipad/i.test(view?.navigator?.platform ?? "");
}
