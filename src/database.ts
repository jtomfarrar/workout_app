import { empty, type State } from "./model";

// A single transaction commits the cursor, new set and schedule status together.
// Revision checks prevent a stale tab from overwriting a newer workout.
export async function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("homestead-strength", 2);
    req.onupgradeneeded = (event) => {
      const db = req.result;
      const store =
        event.oldVersion < 1
          ? db.createObjectStore("journal")
          : req.transaction!.objectStore("journal");
      if (event.oldVersion === 1) {
        const read = store.get("state");
        read.onsuccess = () => {
          if (read.result)
            store.put(
              { ...read.result, lastBackup: read.result.lastBackup ?? 0 },
              "state",
            );
        };
      }
    };
    req.onsuccess = () => {
      req.result.onversionchange = () => req.result.close();
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () =>
      reject(Error("Close other training tabs and reload to update storage."));
  });
}
export function read(db: IDBDatabase): Promise<State> {
  return new Promise((resolve, reject) => {
    const req = db.transaction("journal").objectStore("journal").get("state");
    req.onsuccess = () => resolve(req.result ?? empty());
    req.onerror = () => reject(req.error);
  });
}
export function write(db: IDBDatabase, state: State): Promise<State> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("journal", "readwrite"),
      store = tx.objectStore("journal"),
      req = store.get("state");
    const next = { ...state, revision: state.revision + 1 };
    let stale = false;
    req.onsuccess = () => {
      if ((req.result?.revision ?? 0) !== state.revision) {
        stale = true;
        tx.abort();
        return;
      }
      store.put(next, "state");
    };
    tx.oncomplete = () => resolve(next);
    tx.onabort = () =>
      reject(
        stale
          ? Error("Another tab saved changes. Reload before continuing.")
          : (tx.error ?? Error("Local storage could not save this change.")),
      );
  });
}
