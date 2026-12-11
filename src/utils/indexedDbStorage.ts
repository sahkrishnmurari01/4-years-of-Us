import type { AnniversaryConfig, MediaAssetUrls } from '../types/anniversary';
import {
  GALLERY_SLOT_COUNT,
  createDefaultConfig,
  normalizeAnniversaryConfig,
} from './anniversaryState';
import {
  type BundledMediaItem,
  type KeepsakeBundle,
  dataUrlToBlob,
  mergeBundleAndLocalConfig,
  parseKeepsakeBundle,
} from './keepsakeBundle';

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

async function fetchBundledDefaults(): Promise<KeepsakeBundle | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return null;
  }
  try {
    const response = await fetch('./keepsake-bundle.json', { cache: 'no-cache' });
    if (!response.ok) return null;
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('json') && !contentType.includes('text/plain')) {
      // Static hosts sometimes return index.html (200 OK) on missing routes
      const text = await response.text();
      if (!text.trim().startsWith('{')) return null;
      return parseKeepsakeBundle(JSON.parse(text));
    }
    return parseKeepsakeBundle(await response.json());
  } catch {
    return null;
  }
}

function resolveBundledMediaUrl(item: BundledMediaItem | null | undefined): string | null {
  if (!item) return null;
  if (item.dataUrl.startsWith('data:')) {
    const blob = dataUrlToBlob(item.dataUrl);
    return blob ? URL.createObjectURL(blob) : null;
  }
  return item.dataUrl;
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
  const bundled = await fetchBundledDefaults();

  let localFallbackConfig: Partial<AnniversaryConfig> | null = null;
  try {
    const rawMirror = localStorage.getItem(LOCAL_CONFIG_MIRROR_KEY);
    if (rawMirror) {
      localFallbackConfig = JSON.parse(rawMirror) as Partial<AnniversaryConfig>;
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

    const localConfig = storedConfig ?? localFallbackConfig;
    const config = mergeBundleAndLocalConfig(bundled?.config ?? null, localConfig);

    const mediaMap = new Map<string, StoredMediaRecord>();
    for (const record of mediaRecords) {
      if (record && record.blob) {
        mediaMap.set(record.id, record);
      }
    }

    const photoUrls = config.photos.map((slot, idx) => {
      const rec = mediaMap.get(`photo-${idx}`);
      if (rec) {
        slot.hasMedia = true;
        slot.fileName = rec.fileName;
        return URL.createObjectURL(rec.blob);
      }
      const bundledPhoto = bundled?.media.photos[idx];
      const bundledUrl = resolveBundledMediaUrl(bundledPhoto);
      if (bundledUrl && bundledPhoto) {
        slot.hasMedia = true;
        slot.fileName = bundledPhoto.fileName;
        return bundledUrl;
      }
      return null;
    });

    const finalRec = mediaMap.get('final-image');
    let finalImageUrl = finalRec ? URL.createObjectURL(finalRec.blob) : null;
    if (finalRec) {
      config.hasFinalImage = true;
      config.finalImageFileName = finalRec.fileName;
    } else if (bundled?.media.finalImage) {
      finalImageUrl = resolveBundledMediaUrl(bundled.media.finalImage);
      if (finalImageUrl) {
        config.hasFinalImage = true;
        config.finalImageFileName = bundled.media.finalImage.fileName;
      }
    }

    const musicRec = mediaMap.get('bg-music');
    let musicUrl = musicRec ? URL.createObjectURL(musicRec.blob) : null;
    if (musicRec) {
      config.hasMusic = true;
      if (!config.musicTitle) {
        config.musicTitle = musicRec.fileName;
      }
    } else if (bundled?.media.music) {
      musicUrl = resolveBundledMediaUrl(bundled.media.music);
      if (musicUrl) {
        config.hasMusic = true;
        if (!config.musicTitle) {
          config.musicTitle = bundled.media.music.fileName;
        }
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
    console.warn('Falling back to default/bundled config (IndexedDB unavailable):', err);
    const config = mergeBundleAndLocalConfig(bundled?.config ?? null, localFallbackConfig);
    return {
      config,
      mediaUrls: {
        photoUrls: Array.from({ length: GALLERY_SLOT_COUNT }, (_, idx) =>
          resolveBundledMediaUrl(bundled?.media.photos[idx])
        ),
        finalImageUrl: resolveBundledMediaUrl(bundled?.media.finalImage),
        musicUrl: resolveBundledMediaUrl(bundled?.media.music),
      },
    };
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Failed to encode media.'));
    reader.readAsDataURL(blob);
  });
}

async function optimizeImageBlobForBundle(blob: Blob): Promise<Blob> {
  if (
    blob.size <= 900 * 1024 ||
    blob.type === 'image/gif' ||
    blob.type === 'image/svg+xml' ||
    typeof document === 'undefined'
  ) {
    return blob;
  }

  try {
    const imgUrl = URL.createObjectURL(blob);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode error'));
      el.src = imgUrl;
    });
    URL.revokeObjectURL(imgUrl);

    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return blob;
    ctx.drawImage(img, 0, 0, width, height);

    const compressed = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.88)
    );
    if (compressed && compressed.size < blob.size) {
      return compressed;
    }
    return blob;
  } catch {
    return blob;
  }
}

export async function exportCurrentKeepsakeBundle(
  currentConfig: AnniversaryConfig
): Promise<{ bundle: KeepsakeBundle; jsonBlob: Blob; byteSize: number }> {
  const normalizedConfig = normalizeAnniversaryConfig(currentConfig);
  const bundled = await fetchBundledDefaults();
  const mediaMap = new Map<string, StoredMediaRecord>();

  try {
    const db = await openDatabase();
    const records = await readAllMedia(db);
    db.close();
    for (const rec of records) {
      if (rec && rec.blob) {
        mediaMap.set(rec.id, rec);
      }
    }
  } catch {
    // Continue with bundled fallback if IndexedDB unavailable
  }

  const encodeImageRecord = async (
    key: MediaStorageKey,
    fallbackBundled: BundledMediaItem | null | undefined
  ): Promise<BundledMediaItem | null> => {
    const rec = mediaMap.get(key);
    if (rec) {
      const optimized = await optimizeImageBlobForBundle(rec.blob);
      const dataUrl = await blobToDataUrl(optimized);
      return {
        dataUrl,
        fileName: rec.fileName,
        mimeType: optimized.type || rec.mimeType,
      };
    }
    return fallbackBundled ?? null;
  };

  const photos = await Promise.all(
    Array.from({ length: GALLERY_SLOT_COUNT }, (_, idx) =>
      encodeImageRecord(`photo-${idx}`, bundled?.media.photos[idx])
    )
  );

  const finalImage = await encodeImageRecord('final-image', bundled?.media.finalImage);

  let music: BundledMediaItem | null = null;
  const musicRec = mediaMap.get('bg-music');
  if (musicRec) {
    music = {
      dataUrl: await blobToDataUrl(musicRec.blob),
      fileName: musicRec.fileName,
      mimeType: musicRec.mimeType,
    };
  } else if (bundled?.media.music) {
    music = bundled.media.music;
  }

  const bundle: KeepsakeBundle = {
    version: 1,
    exportedAt: new Date().toISOString(),
    config: {
      ...normalizedConfig,
      photos: normalizedConfig.photos.map((slot, idx) => ({
        ...slot,
        hasMedia: Boolean(photos[idx]),
        fileName: photos[idx]?.fileName,
      })),
      hasFinalImage: Boolean(finalImage),
      finalImageFileName: finalImage?.fileName,
      hasMusic: Boolean(music),
    },
    media: {
      photos,
      finalImage,
      music,
    },
  };

  const jsonText = JSON.stringify(bundle);
  const jsonBlob = new Blob([jsonText], { type: 'application/json' });
  return {
    bundle,
    jsonBlob,
    byteSize: jsonBlob.size,
  };
}

export async function importKeepsakeBundleToStorage(
  bundle: KeepsakeBundle
): Promise<{ config: AnniversaryConfig; mediaUrls: MediaAssetUrls }> {
  await clearAllAnniversaryStorage();
  await saveConfigToStorage(bundle.config);

  const photoUrls: Array<string | null> = [];
  for (let idx = 0; idx < GALLERY_SLOT_COUNT; idx++) {
    const item = bundle.media.photos[idx];
    if (item) {
      const blob = item.dataUrl.startsWith('data:')
        ? dataUrlToBlob(item.dataUrl)
        : await fetch(item.dataUrl).then((r) => r.blob()).catch(() => null);
      if (blob) {
        photoUrls.push(await saveMediaBlobToStorage(`photo-${idx}`, blob, item.fileName));
        continue;
      }
    }
    photoUrls.push(null);
  }

  let finalImageUrl: string | null = null;
  if (bundle.media.finalImage) {
    const item = bundle.media.finalImage;
    const blob = item.dataUrl.startsWith('data:')
      ? dataUrlToBlob(item.dataUrl)
      : await fetch(item.dataUrl).then((r) => r.blob()).catch(() => null);
    if (blob) {
      finalImageUrl = await saveMediaBlobToStorage('final-image', blob, item.fileName);
    }
  }

  let musicUrl: string | null = null;
  if (bundle.media.music) {
    const item = bundle.media.music;
    const blob = item.dataUrl.startsWith('data:')
      ? dataUrlToBlob(item.dataUrl)
      : await fetch(item.dataUrl).then((r) => r.blob()).catch(() => null);
    if (blob) {
      musicUrl = await saveMediaBlobToStorage('bg-music', blob, item.fileName);
    }
  }

  return {
    config: normalizeAnniversaryConfig(bundle.config),
    mediaUrls: {
      photoUrls,
      finalImageUrl,
      musicUrl,
    },
  };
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

export interface CollectedMediaItem {
  base64: string;
  mimeType: string;
  fileName: string;
  byteSize: number;
}

async function compressImageForCloud(blob: Blob): Promise<Blob> {
  if (
    blob.type === 'image/gif' ||
    blob.type === 'image/svg+xml' ||
    typeof document === 'undefined'
  ) {
    return blob;
  }

  // Already small enough to fit comfortably inside a single Firestore chunk
  if (blob.size <= 260 * 1024) {
    return blob;
  }

  try {
    const imgUrl = URL.createObjectURL(blob);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = imgUrl;
    });
    URL.revokeObjectURL(imgUrl);

    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return blob;
    ctx.drawImage(img, 0, 0, width, height);

    for (const quality of [0.84, 0.72, 0.6]) {
      const candidate = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', quality)
      );
      if (candidate && candidate.size < blob.size) {
        if (candidate.size <= 270 * 1024 || quality === 0.6) {
          return candidate;
        }
      }
    }
    return blob;
  } catch {
    return blob;
  }
}

async function blobToCollectedMedia(
  blob: Blob,
  fileName: string,
  mimeType: string,
  isImage: boolean
): Promise<CollectedMediaItem> {
  const finalBlob = isImage ? await compressImageForCloud(blob) : blob;
  const dataUrl = await blobToDataUrl(finalBlob);
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  return {
    base64,
    mimeType: finalBlob.type || mimeType || 'application/octet-stream',
    fileName,
    byteSize: finalBlob.size,
  };
}

async function bundledItemToCollectedMedia(
  item: BundledMediaItem | null | undefined,
  isImage: boolean
): Promise<CollectedMediaItem | null> {
  if (!item) return null;
  const blob = item.dataUrl.startsWith('data:')
    ? dataUrlToBlob(item.dataUrl)
    : await fetch(item.dataUrl).then((r) => r.blob()).catch(() => null);
  if (!blob) return null;
  return blobToCollectedMedia(blob, item.fileName, item.mimeType, isImage);
}

export async function collectCurrentMediaForCloud(): Promise<{
  photos: Array<CollectedMediaItem | null>;
  finalImage: CollectedMediaItem | null;
  music: CollectedMediaItem | null;
}> {
  const bundled = await fetchBundledDefaults();
  const mediaMap = new Map<string, StoredMediaRecord>();

  try {
    const db = await openDatabase();
    const records = await readAllMedia(db);
    db.close();
    for (const rec of records) {
      if (rec && rec.blob) {
        mediaMap.set(rec.id, rec);
      }
    }
  } catch {
    // Fallback to bundled media if IndexedDB unavailable
  }

  const photos: Array<CollectedMediaItem | null> = [];
  for (let idx = 0; idx < GALLERY_SLOT_COUNT; idx++) {
    const rec = mediaMap.get(`photo-${idx}`);
    if (rec) {
      photos.push(await blobToCollectedMedia(rec.blob, rec.fileName, rec.mimeType, true));
    } else {
      photos.push(await bundledItemToCollectedMedia(bundled?.media.photos[idx], true));
    }
  }

  const finalRec = mediaMap.get('final-image');
  const finalImage = finalRec
    ? await blobToCollectedMedia(finalRec.blob, finalRec.fileName, finalRec.mimeType, true)
    : await bundledItemToCollectedMedia(bundled?.media.finalImage, true);

  const musicRec = mediaMap.get('bg-music');
  const music = musicRec
    ? await blobToCollectedMedia(musicRec.blob, musicRec.fileName, musicRec.mimeType, false)
    : await bundledItemToCollectedMedia(bundled?.media.music, false);

  return { photos, finalImage, music };
}


