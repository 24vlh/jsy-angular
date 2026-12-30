import { isDevMode } from "@angular/core";

const told = new Set<string>();

/**
 * Tells the developer what is wrong with the data, while the page goes on with the rest. Each text
 * comes once, because a page that asks its server every few seconds would fill the console.
 */
export function tellDeveloper(problem: string) {
  if (!isDevMode() || told.has(problem)) return;
  told.add(problem);
  console.error(problem);
}
