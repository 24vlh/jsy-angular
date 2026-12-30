import { DOCUMENT } from "@angular/common";
import { InjectionToken, inject } from "@angular/core";

/** Where the library keeps a preference, a draft or a consent. An application can pass its own. */
export interface JsyStore {
  read(key: string): string | null;
  /** Null removes the entry. */
  write(key: string, value: string | null): void;
  /** Tell about changes from another tab. Return a function that stops it. */
  watch?(key: string, changed: () => void): () => void;
}

export function memoryStore(): JsyStore {
  const entries = new Map<string, string>();
  return {
    read: (key) => entries.get(key) ?? null,
    write: (key, value) => {
      if (value === null) entries.delete(key);
      else entries.set(key, value);
    },
  };
}

/** Write only what the store does not hold yet. A store of an application may ask a server. */
export function writeChange(store: JsyStore, key: string, value: string | null) {
  if (store.read(key) !== value) store.write(key, value);
}

/** The storage of the browser. When it is blocked or full, entries last as long as the page. */
export function browserStore(view: Window): JsyStore {
  const fallback = memoryStore();
  return {
    read(key) {
      try {
        return fallback.read(key) ?? view.localStorage.getItem(key);
      } catch {
        return fallback.read(key);
      }
    },
    write(key, value) {
      fallback.write(key, null);
      try {
        if (value === null) view.localStorage.removeItem(key);
        else view.localStorage.setItem(key, value);
      } catch {
        fallback.write(key, value);
      }
    },
    watch(key, changed) {
      // A null key means that another tab cleared everything.
      const listen = (event: StorageEvent) => {
        if (event.key === key || event.key === null) changed();
      };
      view.addEventListener("storage", listen);
      return () => view.removeEventListener("storage", listen);
    },
  };
}

export const JSY_STORE = new InjectionToken<JsyStore>("JSY store", {
  providedIn: "root",
  factory: () => {
    const view = inject(DOCUMENT).defaultView;
    return view && "localStorage" in view ? browserStore(view) : memoryStore();
  },
});
