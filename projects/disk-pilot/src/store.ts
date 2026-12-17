import { apply, type Change, restore, type Session } from "./recovery";

const store = "simulation";

export function openHistory(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("disk-recovery-pilot", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(store);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Blocked database"));
    request.onsuccess = () => resolve(request.result);
  });
}

// Only the winning window may send an intent after this transaction commits.
// Connector evidence arrives later, in a separate revision-checked transaction.
export function transact(
  db: IDBDatabase,
  write?: { revision: number; change: Change },
): Promise<{ state: Session; stale: boolean }> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, write ? "readwrite" : "readonly", { durability: "strict" });
    const records = tx.objectStore(store);
    const read = records.get("session");
    let state: Session;
    let stale = false;
    tx.onabort = () => reject(tx.error ?? new Error("History unavailable"));
    tx.oncomplete = () => resolve({ state, stale });
    read.onsuccess = () => {
      try {
        state = restore(read.result);
        if (!write) return;
        stale = write.revision !== state.revision;
        if (!stale) {
          state = restore(apply(state, write.change));
          records.put(state, "session");
        }
      } catch {
        tx.abort();
      }
    };
  });
}
