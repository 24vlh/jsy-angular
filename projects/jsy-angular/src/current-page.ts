const read = (address: string) => {
  const [whole] = address.split("#", 1);
  const [path, ...rest] = whole.split("?");
  return {
    path: path.replace(/(.)\/+$/, "$1"),
    asked: [...new URLSearchParams(rest.join("?"))],
  };
};
const written = ({ path, asked }: ReturnType<typeof read>) =>
  asked.length ? `${path}?${new URLSearchParams(asked)}` : path;

/**
 * The address that leads to a page or stands closest above it. Null when there is none. An address
 * with something behind "?" fits only a page that has the same there.
 */
export function currentAmong(addresses: Iterable<string | null | undefined>, address: string) {
  const page = read(address);
  let best: ReturnType<typeof read> | null = null;
  for (const entry of addresses) {
    if (!entry) continue;
    const one = read(entry);
    // The first page stands above every other one, so it counts only for itself.
    const above = one.path !== "/" && page.path.startsWith(`${one.path}/`);
    if (one.path !== page.path && !above) continue;
    if (!one.asked.every((want) => page.asked.some((has) => `${has}` === `${want}`))) continue;
    const closer = one.path.length - (best?.path.length ?? -1);
    if (closer > 0 || (!closer && one.asked.length > (best?.asked.length ?? 0))) best = one;
  }
  return best && { address: written(best), exact: best.path === page.path };
}

/** The value of aria-current for a link or a section. */
export function currentMark(
  current: ReturnType<typeof currentAmong>,
  href: string | null | undefined,
) {
  if (!current || !href || written(read(href)) !== current.address) return null;
  return current.exact ? "page" : "true";
}
