import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import type { AnniversaryConfig, MediaAssetUrls, PhotoFrameStyle } from '../types/anniversary';
import {
  GALLERY_SLOT_COUNT,
  createDefaultPhotoSlots,
  normalizeAnniversaryConfig,
} from './anniversaryState';
import {
  type CloudSurpriseSummary,
  MAX_ASSET_CHUNK_CHARS,
  MAX_AUDIO_CHUNKS,
  MAX_IMAGE_CHUNKS,
  base64ChunksToBlob,
  clampConfigForCloud,
  generateShareId,
  isValidShareIdFormat,
  pickMostRecentSurprise,
  splitBase64IntoChunks,
} from './cloudShareHelpers';
import {
  clearAllAnniversaryStorage,
  collectCurrentMediaForCloud,
  saveConfigToStorage,
  saveMediaBlobToStorage,
} from './indexedDbStorage';

const PUBLISHED_SHARE_ID_STORAGE_KEY = 'four_years_published_share_id_v1';

interface CloudSurpriseDoc {
  ownerId: string;
  partnerOneName: string;
  partnerTwoName: string;
  welcomeSubtitle: string;
  welcomeTapHint: string;
  togetherDaysLabel: string;
  loveLetterTitle: string;
  loveLetterBody: string;
  memoriesTitle: string;
  memoriesSubtitle: string;
  photoCaptions: string[];
  photoFrameStyles: PhotoFrameStyle[];
  photoChunkCounts: number[];
  musicTitle: string;
  musicMime: string;
  musicChunks: number;
  finalTitle: string;
  finalMessage: string;
  finalClosingLine: string;
  finalImageChunks: number;
  finalImageMime: string;
}

interface CloudAssetChunkDoc {
  ownerId: string;
  kind: 'photo' | 'final' | 'music';
  slotIndex: number;
  chunkIndex: number;
  mimeType: string;
  fileName: string;
  data: string;
}

export function getSavedPublishedShareId(): string | null {
  try {
    const val = localStorage.getItem(PUBLISHED_SHARE_ID_STORAGE_KEY);
    return isValidShareIdFormat(val) ? val : null;
  } catch {
    return null;
  }
}

export function savePublishedShareId(shareId: string | null): void {
  try {
    if (shareId && isValidShareIdFormat(shareId)) {
      localStorage.setItem(PUBLISHED_SHARE_ID_STORAGE_KEY, shareId);
    } else {
      localStorage.removeItem(PUBLISHED_SHARE_ID_STORAGE_KEY);
    }
  } catch {
    // Ignore storage issues
  }
}

export async function publishSurpriseToCloud(params: {
  config: AnniversaryConfig;
  ownerId: string;
  existingShareId?: string | null;
  onProgress?: (label: string) => void;
}): Promise<{ shareId: string }> {
  const { config, ownerId, existingShareId, onProgress } = params;
  onProgress?.('Preparing your photos, letters, and song...');

  const collected = await collectCurrentMediaForCloud();
  const clamped = clampConfigForCloud(config);

  const photoChunkLists: string[][] = [];
  for (let idx = 0; idx < GALLERY_SLOT_COUNT; idx++) {
    const item = collected.photos[idx];
    if (!item) {
      photoChunkLists.push([]);
      continue;
    }
    const chunks = splitBase64IntoChunks(item.base64, MAX_ASSET_CHUNK_CHARS);
    if (chunks.length > MAX_IMAGE_CHUNKS) {
      throw new Error(
        `Photo ${idx + 1} is too large even after compression. Please use a smaller image.`
      );
    }
    photoChunkLists.push(chunks);
  }

  const finalChunks = collected.finalImage
    ? splitBase64IntoChunks(collected.finalImage.base64, MAX_ASSET_CHUNK_CHARS)
    : [];
  if (finalChunks.length > MAX_IMAGE_CHUNKS) {
    throw new Error('Final surprise photo is too large. Please choose a smaller image.');
  }

  const musicChunks = collected.music
    ? splitBase64IntoChunks(collected.music.base64, MAX_ASSET_CHUNK_CHARS)
    : [];
  if (musicChunks.length > MAX_AUDIO_CHUNKS) {
    throw new Error(
      'Background song is over 10 MB. Please use a compressed MP3 under 10 MB for WhatsApp link sharing.'
    );
  }

  // Decide whether updating an existing shareId owned by this user or creating a fresh one
  let shareId =
    existingShareId && isValidShareIdFormat(existingShareId)
      ? existingShareId
      : generateShareId();
  let isUpdatingExisting = false;

  if (existingShareId && isValidShareIdFormat(existingShareId)) {
    const existingRef = doc(db, 'surprises', shareId);
    try {
      const existingSnap = await getDoc(existingRef);
      if (existingSnap.exists()) {
        const existingData = existingSnap.data() as Partial<CloudSurpriseDoc>;
        if (existingData.ownerId === ownerId) {
          isUpdatingExisting = true;
        } else {
          shareId = generateShareId();
        }
      }
    } catch {
      shareId = generateShareId();
    }
  }

  const parentPath = `surprises/${shareId}`;
  const parentRef = doc(db, 'surprises', shareId);
  const zeroPhotoCounts = Array.from({ length: GALLERY_SLOT_COUNT }, () => 0);

  // Step 1: Write or update parent document first so security rule Master Gate checks pass
  if (isUpdatingExisting) {
    try {
      await updateDoc(parentRef, {
        ...clamped,
        photoChunkCounts: zeroPhotoCounts,
        musicMime: collected.music?.mimeType ?? '',
        musicChunks: 0,
        finalImageChunks: 0,
        finalImageMime: collected.finalImage?.mimeType ?? '',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, parentPath);
    }

    // Clear previous asset chunks before creating fresh chunks
    const assetsPath = `surprises/${shareId}/assets`;
    try {
      const prevAssetsSnap = await getDocs(
        query(
          collection(db, assetsPath),
          where('ownerId', '==', ownerId),
          limit(200)
        )
      );
      await Promise.all(prevAssetsSnap.docs.map((d) => deleteDoc(d.ref)));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, assetsPath);
    }
  } else {
    try {
      await setDoc(parentRef, {
        ownerId,
        ...clamped,
        photoChunkCounts: zeroPhotoCounts,
        musicMime: collected.music?.mimeType ?? '',
        musicChunks: 0,
        finalImageChunks: 0,
        finalImageMime: collected.finalImage?.mimeType ?? '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, parentPath);
    }
  }

  // Step 2: Upload all media chunks
  interface PendingAssetWrite {
    assetId: string;
    payload: Omit<CloudAssetChunkDoc, 'ownerId'> & { ownerId: string; createdAt: unknown };
  }
  const writes: PendingAssetWrite[] = [];

  for (let idx = 0; idx < GALLERY_SLOT_COUNT; idx++) {
    const item = collected.photos[idx];
    const chunks = photoChunkLists[idx];
    if (!item || chunks.length === 0) continue;
    chunks.forEach((chunkData, chunkIdx) => {
      writes.push({
        assetId: `photo_${idx}_${chunkIdx}`,
        payload: {
          ownerId,
          kind: 'photo',
          slotIndex: idx,
          chunkIndex: chunkIdx,
          mimeType: item.mimeType.slice(0, 64),
          fileName: item.fileName.slice(0, 180),
          data: chunkData,
          createdAt: serverTimestamp(),
        },
      });
    });
  }

  if (collected.finalImage && finalChunks.length > 0) {
    finalChunks.forEach((chunkData, chunkIdx) => {
      writes.push({
        assetId: `final_${chunkIdx}`,
        payload: {
          ownerId,
          kind: 'final',
          slotIndex: -1,
          chunkIndex: chunkIdx,
          mimeType: collected.finalImage!.mimeType.slice(0, 64),
          fileName: collected.finalImage!.fileName.slice(0, 180),
          data: chunkData,
          createdAt: serverTimestamp(),
        },
      });
    });
  }

  if (collected.music && musicChunks.length > 0) {
    musicChunks.forEach((chunkData, chunkIdx) => {
      writes.push({
        assetId: `music_${chunkIdx}`,
        payload: {
          ownerId,
          kind: 'music',
          slotIndex: -1,
          chunkIndex: chunkIdx,
          mimeType: collected.music!.mimeType.slice(0, 64),
          fileName: collected.music!.fileName.slice(0, 180),
          data: chunkData,
          createdAt: serverTimestamp(),
        },
      });
    });
  }

  for (let i = 0; i < writes.length; i++) {
    const item = writes[i];
    onProgress?.(`Uploading media (${i + 1} of ${writes.length})...`);
    const chunkPath = `surprises/${shareId}/assets/${item.assetId}`;
    try {
      await setDoc(doc(db, chunkPath), item.payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, chunkPath);
    }
  }

  // Step 3: Finalize chunk counts on parent document so recipients read exact existing chunks
  onProgress?.('Finalizing your WhatsApp surprise link...');
  try {
    await updateDoc(parentRef, {
      photoChunkCounts: photoChunkLists.map((chunks) => chunks.length),
      finalImageChunks: finalChunks.length,
      finalImageMime: collected.finalImage?.mimeType.slice(0, 64) ?? '',
      musicChunks: musicChunks.length,
      musicMime: collected.music?.mimeType.slice(0, 64) ?? '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, parentPath);
  }

  savePublishedShareId(shareId);
  return { shareId };
}

export async function loadSharedSurpriseFromCloud(shareId: string): Promise<
  | { status: 'ok'; config: AnniversaryConfig; mediaUrls: MediaAssetUrls }
  | { status: 'not_found' }
> {
  if (!isValidShareIdFormat(shareId)) {
    return { status: 'not_found' };
  }

  const parentPath = `surprises/${shareId}`;
  let data: CloudSurpriseDoc;
  try {
    const snap = await getDoc(doc(db, parentPath));
    if (!snap.exists()) {
      return { status: 'not_found' };
    }
    data = snap.data() as CloudSurpriseDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, parentPath);
  }

  const fetchChunks = async (prefix: string, count: number): Promise<CloudAssetChunkDoc[]> => {
    if (!count || count <= 0) return [];
    const results = await Promise.all(
      Array.from({ length: count }, async (_, chunkIdx) => {
        const assetPath = `surprises/${shareId}/assets/${prefix}_${chunkIdx}`;
        try {
          const chunkSnap = await getDoc(doc(db, assetPath));
          return chunkSnap.exists() ? (chunkSnap.data() as CloudAssetChunkDoc) : null;
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, assetPath);
        }
      })
    );
    return results.filter((r): r is CloudAssetChunkDoc => r !== null);
  };

  const photoPromises = Array.from({ length: GALLERY_SLOT_COUNT }, (_, slotIdx) => {
    const count = Number(data.photoChunkCounts?.[slotIdx] ?? 0);
    return fetchChunks(`photo_${slotIdx}`, count);
  });

  const [photoChunkArrays, finalChunks, musicChunks] = await Promise.all([
    Promise.all(photoPromises),
    fetchChunks('final', Number(data.finalImageChunks ?? 0)),
    fetchChunks('music', Number(data.musicChunks ?? 0)),
  ]);

  const baseSlots = createDefaultPhotoSlots();
  const photoUrls: Array<string | null> = Array.from(
    { length: GALLERY_SLOT_COUNT },
    () => null
  );

  const normalizedSlots = baseSlots.map((slot, idx) => {
    const chunks = photoChunkArrays[idx] ?? [];
    let hasMedia = false;
    let fileName: string | undefined;
    if (chunks.length > 0) {
      const sorted = [...chunks].sort((a, b) => a.chunkIndex - b.chunkIndex);
      const blob = base64ChunksToBlob(
        sorted.map((c) => c.data),
        sorted[0].mimeType || 'image/jpeg'
      );
      if (blob) {
        photoUrls[idx] = URL.createObjectURL(blob);
        hasMedia = true;
        fileName = sorted[0].fileName;
      }
    }

    const incomingStyle = data.photoFrameStyles?.[idx];
    const validStyle: PhotoFrameStyle =
      incomingStyle === 'polaroid' ||
      incomingStyle === 'scrapbook' ||
      incomingStyle === 'postcard'
        ? incomingStyle
        : slot.frameStyle;

    return {
      index: idx,
      caption: typeof data.photoCaptions?.[idx] === 'string' ? data.photoCaptions[idx] : '',
      frameStyle: validStyle,
      hasMedia,
      fileName,
    };
  });

  let finalImageUrl: string | null = null;
  let finalImageFileName: string | undefined;
  if (finalChunks.length > 0) {
    const sorted = [...finalChunks].sort((a, b) => a.chunkIndex - b.chunkIndex);
    const blob = base64ChunksToBlob(
      sorted.map((c) => c.data),
      data.finalImageMime || sorted[0].mimeType || 'image/jpeg'
    );
    if (blob) {
      finalImageUrl = URL.createObjectURL(blob);
      finalImageFileName = sorted[0].fileName;
    }
  }

  let musicUrl: string | null = null;
  if (musicChunks.length > 0) {
    const sorted = [...musicChunks].sort((a, b) => a.chunkIndex - b.chunkIndex);
    const blob = base64ChunksToBlob(
      sorted.map((c) => c.data),
      data.musicMime || sorted[0].mimeType || 'audio/mpeg'
    );
    if (blob) {
      musicUrl = URL.createObjectURL(blob);
    }
  }

  const config = normalizeAnniversaryConfig({
    partnerOneName: data.partnerOneName,
    partnerTwoName: data.partnerTwoName,
    welcomeSubtitle: data.welcomeSubtitle,
    welcomeTapHint: data.welcomeTapHint,
    togetherDaysLabel: data.togetherDaysLabel,
    loveLetterTitle: data.loveLetterTitle,
    loveLetterBody: data.loveLetterBody,
    memoriesTitle: data.memoriesTitle,
    memoriesSubtitle: data.memoriesSubtitle,
    photos: normalizedSlots,
    musicTitle: data.musicTitle,
    hasMusic: Boolean(musicUrl),
    finalTitle: data.finalTitle,
    finalMessage: data.finalMessage,
    finalClosingLine: data.finalClosingLine,
    hasFinalImage: Boolean(finalImageUrl),
    finalImageFileName,
  });

  return {
    status: 'ok',
    config,
    mediaUrls: {
      photoUrls,
      finalImageUrl,
      musicUrl,
    },
  };
}

export async function fetchLatestUserSurpriseSummary(
  ownerId: string
): Promise<CloudSurpriseSummary | null> {
  if (!ownerId) return null;
  const path = 'surprises';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', ownerId),
      limit(5)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;

    const summaries: CloudSurpriseSummary[] = snap.docs.map((docSnap) => {
      const data = docSnap.data() as Partial<CloudSurpriseDoc> & {
        updatedAt?: { toMillis?: () => number };
      };
      const photoCount = Array.isArray(data.photoChunkCounts)
        ? data.photoChunkCounts.filter((c) => Number(c) > 0).length
        : 0;
      const updatedAtMillis =
        typeof data.updatedAt?.toMillis === 'function' ? data.updatedAt.toMillis() : 0;

      return {
        shareId: docSnap.id,
        partnerOneName: data.partnerOneName || 'AVANTIKA',
        partnerTwoName: data.partnerTwoName || 'GUNJAN',
        updatedAtMillis,
        photoCount,
        hasMusic: Number(data.musicChunks ?? 0) > 0,
        hasLetter: typeof data.loveLetterBody === 'string' && data.loveLetterBody.trim() !== '',
      };
    });

    return pickMostRecentSurprise(summaries);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function restoreCloudSurpriseToLocalStorage(
  shareId: string
): Promise<{ config: AnniversaryConfig; mediaUrls: MediaAssetUrls } | null> {
  if (!isValidShareIdFormat(shareId)) return null;

  const parentPath = `surprises/${shareId}`;
  let data: CloudSurpriseDoc;
  try {
    const snap = await getDoc(doc(db, parentPath));
    if (!snap.exists()) return null;
    data = snap.data() as CloudSurpriseDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, parentPath);
  }

  const fetchChunks = async (prefix: string, count: number): Promise<CloudAssetChunkDoc[]> => {
    if (!count || count <= 0) return [];
    const results = await Promise.all(
      Array.from({ length: count }, async (_, chunkIdx) => {
        const assetPath = `surprises/${shareId}/assets/${prefix}_${chunkIdx}`;
        try {
          const chunkSnap = await getDoc(doc(db, assetPath));
          return chunkSnap.exists() ? (chunkSnap.data() as CloudAssetChunkDoc) : null;
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, assetPath);
        }
      })
    );
    return results.filter((r): r is CloudAssetChunkDoc => r !== null);
  };

  const photoPromises = Array.from({ length: GALLERY_SLOT_COUNT }, (_, slotIdx) =>
    fetchChunks(`photo_${slotIdx}`, Number(data.photoChunkCounts?.[slotIdx] ?? 0))
  );

  const [photoChunkArrays, finalChunks, musicChunks] = await Promise.all([
    Promise.all(photoPromises),
    fetchChunks('final', Number(data.finalImageChunks ?? 0)),
    fetchChunks('music', Number(data.musicChunks ?? 0)),
  ]);

  await clearAllAnniversaryStorage();

  const baseSlots = createDefaultPhotoSlots();
  const photoUrls: Array<string | null> = Array.from(
    { length: GALLERY_SLOT_COUNT },
    () => null
  );

  for (let idx = 0; idx < GALLERY_SLOT_COUNT; idx++) {
    const chunks = photoChunkArrays[idx] ?? [];
    if (chunks.length > 0) {
      const sorted = [...chunks].sort((a, b) => a.chunkIndex - b.chunkIndex);
      const blob = base64ChunksToBlob(
        sorted.map((c) => c.data),
        sorted[0].mimeType || 'image/jpeg'
      );
      if (blob) {
        const fileName = sorted[0].fileName || `memory-${idx + 1}.jpg`;
        photoUrls[idx] = await saveMediaBlobToStorage(`photo-${idx}`, blob, fileName);
        baseSlots[idx].hasMedia = true;
        baseSlots[idx].fileName = fileName;
      }
    }
    const incomingStyle = data.photoFrameStyles?.[idx];
    if (
      incomingStyle === 'polaroid' ||
      incomingStyle === 'scrapbook' ||
      incomingStyle === 'postcard'
    ) {
      baseSlots[idx].frameStyle = incomingStyle;
    }
    if (typeof data.photoCaptions?.[idx] === 'string') {
      baseSlots[idx].caption = data.photoCaptions[idx];
    }
  }

  let finalImageUrl: string | null = null;
  let finalImageFileName: string | undefined;
  if (finalChunks.length > 0) {
    const sorted = [...finalChunks].sort((a, b) => a.chunkIndex - b.chunkIndex);
    const blob = base64ChunksToBlob(
      sorted.map((c) => c.data),
      data.finalImageMime || sorted[0].mimeType || 'image/jpeg'
    );
    if (blob) {
      finalImageFileName = sorted[0].fileName || 'final-surprise.jpg';
      finalImageUrl = await saveMediaBlobToStorage('final-image', blob, finalImageFileName);
    }
  }

  let musicUrl: string | null = null;
  if (musicChunks.length > 0) {
    const sorted = [...musicChunks].sort((a, b) => a.chunkIndex - b.chunkIndex);
    const blob = base64ChunksToBlob(
      sorted.map((c) => c.data),
      data.musicMime || sorted[0].mimeType || 'audio/mpeg'
    );
    if (blob) {
      const musicFileName = sorted[0].fileName || data.musicTitle || 'song.mp3';
      musicUrl = await saveMediaBlobToStorage('bg-music', blob, musicFileName);
    }
  }

  const config = normalizeAnniversaryConfig({
    partnerOneName: data.partnerOneName,
    partnerTwoName: data.partnerTwoName,
    welcomeSubtitle: data.welcomeSubtitle,
    welcomeTapHint: data.welcomeTapHint,
    togetherDaysLabel: data.togetherDaysLabel,
    loveLetterTitle: data.loveLetterTitle,
    loveLetterBody: data.loveLetterBody,
    memoriesTitle: data.memoriesTitle,
    memoriesSubtitle: data.memoriesSubtitle,
    photos: baseSlots,
    musicTitle: data.musicTitle,
    hasMusic: Boolean(musicUrl),
    finalTitle: data.finalTitle,
    finalMessage: data.finalMessage,
    finalClosingLine: data.finalClosingLine,
    hasFinalImage: Boolean(finalImageUrl),
    finalImageFileName,
  });

  await saveConfigToStorage(config);
  savePublishedShareId(shareId);

  return {
    config,
    mediaUrls: {
      photoUrls,
      finalImageUrl,
      musicUrl,
    },
  };
}

