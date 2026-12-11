import type { AnniversaryConfig, MediaAssetUrls } from '../types/anniversary';
import {
  GALLERY_SLOT_COUNT,
  createDefaultConfig,
  normalizeAnniversaryConfig,
} from './anniversaryState';

const DB_NAME = 'four_years_anniversary_db';
const DB_VERSION = 1;
const CONFIG_STORE = 'config';
const MEDIA_STORE = 'media';
const CONFIG_KEY = 'anniversary_config';
const LOCAL_CONFIG_MIRROR_KEY = 'four_years_anniversary_config_v1';

export type MediaStorageKey =
  | `photo-${number}`
  | 'final-image'
  | 'bg-music';

interface StoredMediaRecord {
  id: MediaStorageKey;
  blob: Blob;
  fileName: string;
  mimeType: string;
  updatedAt: number;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB is unavailable in this environment.'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(CONFIG_STORE)) {
        db.createObjectStore(CONFIG_STORE);
      }
      if (!db.objectStoreNames.contains(MEDIA_STORE)) {
        db.createObjectStore(MEDIA_STORE, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Failed to open IndexedDB.'));
  });
}

function readFromStore<T>(
  db: IDBDatabase,
  storeName: string,
  key: IDBValidKey
): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB read failed.'));
  });
}

function readAllMedia(db: IDBDatabase): Promise<StoredMediaRecord[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(MEDIA_STORE, 'readonly');
    const store = tx.objectStore(MEDIA_STORE);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as StoredMediaRecord[]) ?? []);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB media read failed.'));
  });
}

export async function saveConfigToStorage(config: AnniversaryConfig): Promise<void> {
  const normalized = normalizeAnniversaryConfig(config);
  try {
    localStorage.setItem(LOCAL_CONFIG_MIRROR_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore localStorage quota issues; IndexedDB is primary.
  }

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(CONFIG_STORE, 'readwrite');
      const store = tx.objectStore(CONFIG_STORE);
      const req = store.put(normalized, CONFIG_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error('Failed to save config.'));
      tx.oncomplete = () => db.close();
    });
  } catch (err) {
    console.warn('Unable to write config to IndexedDB:', err);
  }
}

export async function saveMediaBlobToStorage(
  key: MediaStorageKey,
  blob: Blob,
  fileName: string
): Promise<string> {
  const objectUrl = URL.createObjectURL(blob);
  const record: StoredMediaRecord = {
    id: key,
    blob,
    fileName,
    mimeType: blob.type || 'application/octet-stream',
    updatedAt: Date.now(),
  };

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE, 'readwrite');
      const store = tx.objectStore(MEDIA_STORE);
      const req = store.put(record);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error('Failed to save media.'));
      tx.oncomplete = () => db.close();
    });
  } catch (err) {
    console.warn('Unable to save media to IndexedDB:', err);
  }

  return objectUrl;
}

export async function deleteMediaBlobFromStorage(key: MediaStorageKey): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE, 'readwrite');
      const store = tx.objectStore(MEDIA_STORE);
      const req = store.delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error('Failed to delete media.'));
      tx.oncomplete = () => db.close();
    });
  } catch (err) {
    console.warn('Unable to delete media from IndexedDB:', err);
  }
}

export async function loadAnniversaryStorage(): Promise<{
  config: AnniversaryConfig;
  mediaUrls: MediaAssetUrls;
}> {
  const emptyMediaUrls: MediaAssetUrls = {
    photoUrls: Array.from({ length: GALLERY_SLOT_COUNT }, () => null),
    finalImageUrl: null,
    musicUrl: null,
  };

  let fallbackConfig = createDefaultConfig();
  try {
    const rawMirror = localStorage.getItem(LOCAL_CONFIG_MIRROR_KEY);
    if (rawMirror) {
      fallbackConfig = normalizeAnniversaryConfig(JSON.parse(rawMirror));
    }
  } catch {
    // Ignore corrupt localStorage mirror.
  }

  try {
    const db = await openDatabase();
    const [storedConfig, mediaRecords] = await Promise.all([
      readFromStore<Partial<AnniversaryConfig>>(db, CONFIG_STORE, CONFIG_KEY),
      readAllMedia(db),
    ]);
    db.close();

    const config = storedConfig
      ? normalizeAnniversaryConfig(storedConfig)
      : fallbackConfig;

    const mediaMap = new Map<string, StoredMediaRecord>();
    for (const record of mediaRecords) {
      if (record && record.blob) {
        mediaMap.set(record.id, record);
      }
    }

    const photoUrls = config.photos.map((slot, idx) => {
      const rec = mediaMap.get(`photo-${idx}`);
      if (!rec) return null;
      slot.hasMedia = true;
      slot.fileName = rec.fileName;
      return URL.createObjectURL(rec.blob);
    });

    const finalRec = mediaMap.get('final-image');
    const finalImageUrl = finalRec ? URL.createObjectURL(finalRec.blob) : null;
    if (finalRec) {
      config.hasFinalImage = true;
      config.finalImageFileName = finalRec.fileName;
    }

    const musicRec = mediaMap.get('bg-music');
    const musicUrl = musicRec ? URL.createObjectURL(musicRec.blob) : null;
    if (musicRec) {
      config.hasMusic = true;
      if (!config.musicTitle) {
        config.musicTitle = musicRec.fileName;
      }
    }

    return {
      config,
      mediaUrls: {
        photoUrls,
        finalImageUrl,
        musicUrl,
      },
    };
  } catch (err) {
    console.warn('Falling back to default config (IndexedDB unavailable):', err);
    return {
      config: fallbackConfig,
      mediaUrls: emptyMediaUrls,
    };
  }
}

export async function clearAllAnniversaryStorage(): Promise<void> {
  try {
    localStorage.removeItem(LOCAL_CONFIG_MIRROR_KEY);
  } catch {
    // Ignore
  }

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([CONFIG_STORE, MEDIA_STORE], 'readwrite');
      tx.objectStore(CONFIG_STORE).clear();
      tx.objectStore(MEDIA_STORE).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error ?? new Error('Failed to clear storage.'));
    });
  } catch (err) {
    console.warn('Unable to clear IndexedDB:', err);
  }
}
