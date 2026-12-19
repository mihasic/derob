import type { StateStorage } from 'zustand/middleware';

const database = new Promise<IDBDatabase>((resolve, reject) => {
  const request = indexedDB.open('HavenDrive', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('profiles');
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
  request.onblocked = () => reject(new Error('Save database blocked'));
}).catch(() => null);

async function write(key: string, value: string | null) {
  const db = await database;
  if (!db) throw new Error('IndexedDB unavailable');
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('profiles', 'readwrite');
    const profiles = tx.objectStore('profiles');
    if (value === null) profiles.delete(key);
    else profiles.put(value, key);
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}

// Keep a synchronous recovery copy until the database transaction commits.
// This also imports profiles from builds that only used localStorage.
export const profileStorage: StateStorage = {
  async getItem(key) {
    let recovery: string | null = null;
    try {
      recovery = localStorage.getItem(key);
    } catch {
      /* private browsing */
    }
    if (recovery) {
      await this.setItem(key, recovery);
      return recovery;
    }
    const db = await database;
    if (!db) return null;
    return new Promise<string | null>((resolve) => {
      const read = db.transaction('profiles').objectStore('profiles').get(key);
      read.onsuccess = () => resolve(read.result ?? null);
      read.onerror = () => resolve(null);
    });
  },
  async setItem(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* database may still be available */
    }
    try {
      await write(key, value);
      if (localStorage.getItem(key) === value) localStorage.removeItem(key);
    } catch (error) {
      console.warn('Profile backup retained if available', error);
    }
  },
  async removeItem(key) {
    try {
      localStorage.removeItem(key);
    } catch {
      /* private browsing */
    }
    await write(key, null).catch(console.warn);
  },
};
