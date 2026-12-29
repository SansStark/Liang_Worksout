import type { Trail } from './gpx';

export type Entry = {
  id: string;
  file: File;
  name: string;
  distance: number;
  up: number | null;
  viewed: number;
};

export async function entryFor(file: File, trail: Trail): Promise<Entry> {
  const bytes = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  const id = Array.from(new Uint8Array(bytes), (n) =>
    n.toString(16).padStart(2, '0')
  ).join('');
  return {
    id,
    file,
    name: trail.name,
    distance: trail.distance,
    up: trail.missing ? null : trail.up,
    viewed: Date.now(),
  };
}

// Keep the original file in IndexedDB. Only the selected route needs XML parsing.
async function library<T>(
  request: (store: IDBObjectStore) => IDBRequest<T>,
  mode: 'readonly' | 'readwrite' = 'readonly'
) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('liang-trails', 1);
    open.onupgradeneeded = () =>
      open.result.createObjectStore('routes', { keyPath: 'id' });
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('routes', mode);
      const query = request(tx.objectStore('routes'));
      tx.oncomplete = () => resolve(query.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export const listRoutes = async (): Promise<Entry[]> =>
  (await library((store) => store.getAll())).sort(
    (a: Entry, b: Entry) => b.viewed - a.viewed
  );
export const saveRoute = (entry: Entry) =>
  library((store) => store.put(entry), 'readwrite');
export const removeRoute = (id: string) =>
  library((store) => store.delete(id), 'readwrite');
