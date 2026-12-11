import type { AnniversaryConfig } from '../types/anniversary';
import {
  GALLERY_SLOT_COUNT,
  createDefaultConfig,
  normalizeAnniversaryConfig,
} from './anniversaryState';

export interface BundledMediaItem {
  dataUrl: string;
  fileName: string;
  mimeType: string;
}

export interface KeepsakeBundle {
  version: 1;
  exportedAt: string;
  config: AnniversaryConfig;
  media: {
    photos: Array<BundledMediaItem | null>;
    finalImage: BundledMediaItem | null;
    music: BundledMediaItem | null;
  };
}

function normalizeBundledMediaItem(raw: unknown): BundledMediaItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<BundledMediaItem>;
  if (typeof candidate.dataUrl !== 'string' || candidate.dataUrl.trim() === '') {
    return null;
  }
  return {
    dataUrl: candidate.dataUrl,
    fileName:
      typeof candidate.fileName === 'string' && candidate.fileName.trim() !== ''
        ? candidate.fileName
        : 'asset',
    mimeType:
      typeof candidate.mimeType === 'string' && candidate.mimeType.trim() !== ''
        ? candidate.mimeType
        : 'application/octet-stream',
  };
}

export function parseKeepsakeBundle(raw: unknown): KeepsakeBundle | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<KeepsakeBundle>;
  if (!candidate.config || typeof candidate.config !== 'object') return null;

  const config = normalizeAnniversaryConfig(candidate.config);
  const rawPhotos = Array.isArray(candidate.media?.photos)
    ? candidate.media.photos
    : [];

  const photos = Array.from({ length: GALLERY_SLOT_COUNT }, (_, idx) =>
    normalizeBundledMediaItem(rawPhotos[idx])
  );
  const finalImage = normalizeBundledMediaItem(candidate.media?.finalImage);
  const music = normalizeBundledMediaItem(candidate.media?.music);

  // Sync flags on config with actual media entries present in the bundle
  config.photos = config.photos.map((slot, idx) => ({
    ...slot,
    hasMedia: Boolean(photos[idx]) || slot.hasMedia,
    fileName: photos[idx]?.fileName ?? slot.fileName,
  }));
  config.hasFinalImage = Boolean(finalImage) || config.hasFinalImage;
  config.finalImageFileName = finalImage?.fileName ?? config.finalImageFileName;
  config.hasMusic = Boolean(music) || config.hasMusic;
  if (music && !config.musicTitle) {
    config.musicTitle = music.fileName;
  }

  return {
    version: 1,
    exportedAt:
      typeof candidate.exportedAt === 'string'
        ? candidate.exportedAt
        : new Date().toISOString(),
    config,
    media: {
      photos,
      finalImage,
      music,
    },
  };
}

/**
 * Merges a deployed default bundle with local IndexedDB overrides.
 * Guarantees any locally written love letters, final messages, captions,
 * and uploaded media are preserved rather than overwritten by defaults.
 */
export function mergeBundleAndLocalConfig(
  bundledConfig: AnniversaryConfig | null,
  localConfig: Partial<AnniversaryConfig> | null
): AnniversaryConfig {
  const baseDefaults = createDefaultConfig();
  const normalizedBundle = bundledConfig
    ? normalizeAnniversaryConfig(bundledConfig)
    : baseDefaults;

  if (!localConfig) {
    return normalizedBundle;
  }

  const normalizedLocal = normalizeAnniversaryConfig(localConfig);

  const pickText = (
    localVal: string,
    bundleVal: string,
    defaultVal: string
  ): string => {
    if (localVal !== defaultVal) return localVal;
    return bundleVal;
  };

  return {
    partnerOneName: pickText(
      normalizedLocal.partnerOneName,
      normalizedBundle.partnerOneName,
      baseDefaults.partnerOneName
    ),
    partnerTwoName: pickText(
      normalizedLocal.partnerTwoName,
      normalizedBundle.partnerTwoName,
      baseDefaults.partnerTwoName
    ),
    welcomeSubtitle: pickText(
      normalizedLocal.welcomeSubtitle,
      normalizedBundle.welcomeSubtitle,
      baseDefaults.welcomeSubtitle
    ),
    welcomeTapHint: pickText(
      normalizedLocal.welcomeTapHint,
      normalizedBundle.welcomeTapHint,
      baseDefaults.welcomeTapHint
    ),
    togetherDaysLabel: pickText(
      normalizedLocal.togetherDaysLabel,
      normalizedBundle.togetherDaysLabel,
      baseDefaults.togetherDaysLabel
    ),
    loveLetterTitle: pickText(
      normalizedLocal.loveLetterTitle,
      normalizedBundle.loveLetterTitle,
      baseDefaults.loveLetterTitle
    ),
    // Preserve locally written love letter; fall back to bundle only if local is blank
    loveLetterBody:
      normalizedLocal.loveLetterBody.trim() !== ''
        ? normalizedLocal.loveLetterBody
        : normalizedBundle.loveLetterBody,
    memoriesTitle: pickText(
      normalizedLocal.memoriesTitle,
      normalizedBundle.memoriesTitle,
      baseDefaults.memoriesTitle
    ),
    memoriesSubtitle: pickText(
      normalizedLocal.memoriesSubtitle,
      normalizedBundle.memoriesSubtitle,
      baseDefaults.memoriesSubtitle
    ),
    photos: normalizedLocal.photos.map((localSlot, idx) => {
      const bundleSlot = normalizedBundle.photos[idx];
      return {
        index: idx,
        caption:
          localSlot.caption.trim() !== ''
            ? localSlot.caption
            : bundleSlot?.caption ?? '',
        frameStyle: localSlot.frameStyle || bundleSlot?.frameStyle || 'polaroid',
        hasMedia: localSlot.hasMedia || Boolean(bundleSlot?.hasMedia),
        fileName: localSlot.fileName ?? bundleSlot?.fileName,
      };
    }),
    musicTitle:
      normalizedLocal.musicTitle.trim() !== ''
        ? normalizedLocal.musicTitle
        : normalizedBundle.musicTitle,
    hasMusic: normalizedLocal.hasMusic || normalizedBundle.hasMusic,
    finalTitle: pickText(
      normalizedLocal.finalTitle,
      normalizedBundle.finalTitle,
      baseDefaults.finalTitle
    ),
    // Preserve locally written final message; fall back to bundle only if local is blank
    finalMessage:
      normalizedLocal.finalMessage.trim() !== ''
        ? normalizedLocal.finalMessage
        : normalizedBundle.finalMessage,
    finalClosingLine: pickText(
      normalizedLocal.finalClosingLine,
      normalizedBundle.finalClosingLine,
      baseDefaults.finalClosingLine
    ),
    hasFinalImage: normalizedLocal.hasFinalImage || normalizedBundle.hasFinalImage,
    finalImageFileName:
      normalizedLocal.finalImageFileName ?? normalizedBundle.finalImageFileName,
  };
}

export function dataUrlToBlob(dataUrl: string): Blob | null {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1 || !dataUrl.startsWith('data:')) {
    return null;
  }
  const header = dataUrl.slice(5, commaIdx);
  const payload = dataUrl.slice(commaIdx + 1);
  const isBase64 = header.includes(';base64');
  const mimeType = header.split(';')[0] || 'application/octet-stream';

  try {
    if (isBase64) {
      const binary = atob(payload);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new Blob([bytes], { type: mimeType });
    }
    const decoded = decodeURIComponent(payload);
    return new Blob([decoded], { type: mimeType });
  } catch {
    return null;
  }
}

export function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
