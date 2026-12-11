import type { AnniversaryConfig, PhotoFrameStyle } from '../types/anniversary';
import { GALLERY_SLOT_COUNT, normalizeAnniversaryConfig } from './anniversaryState';

export const MAX_ASSET_CHUNK_CHARS = 380_000;
export const MAX_IMAGE_CHUNKS = 10;
export const MAX_AUDIO_CHUNKS = 40;

const VALID_SHARE_ID_REGEX = /^[a-zA-Z0-9_-]{12,64}$/;
const URL_SAFE_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';

export function isValidShareIdFormat(shareId: string | null | undefined): shareId is string {
  return typeof shareId === 'string' && VALID_SHARE_ID_REGEX.test(shareId);
}

export function parseShareIdFromSearch(search: string): string | null {
  const params = new URLSearchParams(search);
  const candidate = params.get('s')?.trim() ?? '';
  return isValidShareIdFormat(candidate) ? candidate : null;
}

export function generateShareId(length = 22): string {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = '';
  for (let i = 0; i < length; i++) {
    out += URL_SAFE_ALPHABET[bytes[i] % URL_SAFE_ALPHABET.length];
  }
  return out;
}

export function buildShareUrl(origin: string, pathname: string, shareId: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${cleanOrigin}${cleanPath}?s=${encodeURIComponent(shareId)}`;
}

export function buildWhatsAppShareUrl(
  shareUrl: string,
  partnerOneName: string,
  partnerTwoName: string
): string {
  const one = partnerOneName.trim() || 'Avantika';
  const two = partnerTwoName.trim() || 'Gunjan';
  const message = `I made a little anniversary surprise for you (${one} ❤️ ${two}). Tap this link to open it with sound on:\n${shareUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function splitBase64IntoChunks(
  base64Payload: string,
  maxChunkChars: number = MAX_ASSET_CHUNK_CHARS
): string[] {
  if (!base64Payload) return [];
  const chunks: string[] = [];
  for (let offset = 0; offset < base64Payload.length; offset += maxChunkChars) {
    chunks.push(base64Payload.slice(offset, offset + maxChunkChars));
  }
  return chunks;
}

export function extractBase64FromDataUrl(dataUrl: string): {
  base64: string;
  mimeType: string;
} | null {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1 || !dataUrl.startsWith('data:')) {
    return null;
  }
  const header = dataUrl.slice(5, commaIdx);
  const mimeType = header.split(';')[0] || 'application/octet-stream';
  const base64 = dataUrl.slice(commaIdx + 1);
  if (!base64) return null;
  return { base64, mimeType };
}

export function base64ChunksToBlob(chunks: string[], mimeType: string): Blob | null {
  if (!Array.isArray(chunks) || chunks.length === 0) return null;
  try {
    const joined = chunks.join('');
    const binary = atob(joined);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mimeType || 'application/octet-stream' });
  } catch {
    return null;
  }
}

function clampString(val: string, maxLen: number): string {
  return val.length <= maxLen ? val : val.slice(0, maxLen);
}

export interface ClampedCloudTextPayload {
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
  musicTitle: string;
  finalTitle: string;
  finalMessage: string;
  finalClosingLine: string;
}

export function clampConfigForCloud(config: AnniversaryConfig): ClampedCloudTextPayload {
  const norm = normalizeAnniversaryConfig(config);
  const photos = Array.from({ length: GALLERY_SLOT_COUNT }, (_, idx) => norm.photos[idx]);
  return {
    partnerOneName: clampString(norm.partnerOneName.trim() || 'AVANTIKA', 80),
    partnerTwoName: clampString(norm.partnerTwoName.trim() || 'GUNJAN', 80),
    welcomeSubtitle: clampString(norm.welcomeSubtitle, 200),
    welcomeTapHint: clampString(norm.welcomeTapHint, 140),
    togetherDaysLabel: clampString(norm.togetherDaysLabel, 120),
    loveLetterTitle: clampString(norm.loveLetterTitle, 120),
    loveLetterBody: clampString(norm.loveLetterBody, 25000),
    memoriesTitle: clampString(norm.memoriesTitle, 120),
    memoriesSubtitle: clampString(norm.memoriesSubtitle, 200),
    photoCaptions: photos.map((slot) => clampString(slot?.caption ?? '', 240)),
    photoFrameStyles: photos.map((slot) => slot?.frameStyle ?? 'polaroid'),
    musicTitle: clampString(norm.musicTitle, 160),
    finalTitle: clampString(norm.finalTitle, 120),
    finalMessage: clampString(norm.finalMessage, 25000),
    finalClosingLine: clampString(norm.finalClosingLine, 160),
  };
}

export function hasLocalCustomizations(
  config: AnniversaryConfig,
  hasAnyLocalMedia: boolean
): boolean {
  if (hasAnyLocalMedia) return true;
  if (config.loveLetterBody.trim() !== '') return true;
  if (config.finalMessage.trim() !== '') return true;
  if (config.photos.some((slot) => slot.caption.trim() !== '')) return true;
  return false;
}

export interface CloudSurpriseSummary {
  shareId: string;
  partnerOneName: string;
  partnerTwoName: string;
  updatedAtMillis: number;
  photoCount: number;
  hasMusic: boolean;
  hasLetter: boolean;
}

export function pickMostRecentSurprise(
  items: CloudSurpriseSummary[]
): CloudSurpriseSummary | null {
  if (!Array.isArray(items) || items.length === 0) return null;
  return [...items].sort((a, b) => b.updatedAtMillis - a.updatedAtMillis)[0] ?? null;
}

export function formatFirebaseAuthError(
  error: unknown,
  currentHostname: string
): string | null {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  if (raw.includes('popup-closed-by-user') || raw.includes('cancelled-popup-request')) {
    return null;
  }
  if (raw.includes('unauthorized-domain')) {
    return `Add "${currentHostname}" in Firebase Console → Authentication → Settings → Authorized domains so Google Sign-In works on this website.`;
  }
  if (raw.includes('popup-blocked')) {
    return 'Sign-in popup was blocked on your phone browser. Allow popups for this site and tap again.';
  }
  return 'Could not complete Google sign-in. Please allow popups and try again.';
}

