import type { AnniversaryConfig, GalleryPhotoSlot, PageId, PhotoFrameStyle } from '../types/anniversary';

export const GALLERY_SLOT_COUNT = 10;

const FRAME_PATTERN: PhotoFrameStyle[] = [
  'polaroid',
  'scrapbook',
  'postcard',
  'polaroid',
  'scrapbook',
  'polaroid',
  'postcard',
  'scrapbook',
  'polaroid',
  'postcard',
];

export function createDefaultPhotoSlots(): GalleryPhotoSlot[] {
  return Array.from({ length: GALLERY_SLOT_COUNT }, (_, index) => ({
    index,
    caption: '',
    frameStyle: FRAME_PATTERN[index % FRAME_PATTERN.length],
    hasMedia: false,
  }));
}

export function createDefaultConfig(): AnniversaryConfig {
  return {
    partnerOneName: 'AVANTIKA',
    partnerTwoName: 'GUNJAN',
    welcomeSubtitle: 'Four Years, Countless Memories, One Forever.',
    welcomeTapHint: 'Tap the heart to begin our story ❤️',
    togetherDaysLabel: 'Together for 4 Years · 1,461 Days',
    loveLetterTitle: 'A Letter From My Heart',
    loveLetterBody: '',
    memoriesTitle: 'Our Beautiful Memories',
    memoriesSubtitle: 'Every picture holds a thousand feelings.',
    photos: createDefaultPhotoSlots(),
    musicTitle: '',
    hasMusic: false,
    finalTitle: 'And Finally...',
    finalMessage: '',
    finalClosingLine: 'Happy 4 Years, My Love ❤️',
    hasFinalImage: false,
  };
}

export function normalizePhotoSlots(
  slots: Partial<GalleryPhotoSlot>[] | undefined | null
): GalleryPhotoSlot[] {
  const defaults = createDefaultPhotoSlots();
  if (!Array.isArray(slots)) {
    return defaults;
  }

  return defaults.map((fallback, idx) => {
    const incoming = slots[idx];
    if (!incoming || typeof incoming !== 'object') {
      return fallback;
    }
    const validStyle: PhotoFrameStyle =
      incoming.frameStyle === 'polaroid' ||
      incoming.frameStyle === 'scrapbook' ||
      incoming.frameStyle === 'postcard'
        ? incoming.frameStyle
        : fallback.frameStyle;

    return {
      index: idx,
      caption: typeof incoming.caption === 'string' ? incoming.caption : '',
      frameStyle: validStyle,
      hasMedia: Boolean(incoming.hasMedia),
      fileName: typeof incoming.fileName === 'string' ? incoming.fileName : undefined,
    };
  });
}

export function normalizeAnniversaryConfig(
  raw: Partial<AnniversaryConfig> | null | undefined
): AnniversaryConfig {
  const defaults = createDefaultConfig();
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }

  return {
    partnerOneName:
      typeof raw.partnerOneName === 'string' && raw.partnerOneName.trim() !== ''
        ? raw.partnerOneName
        : defaults.partnerOneName,
    partnerTwoName:
      typeof raw.partnerTwoName === 'string' && raw.partnerTwoName.trim() !== ''
        ? raw.partnerTwoName
        : defaults.partnerTwoName,
    welcomeSubtitle:
      typeof raw.welcomeSubtitle === 'string' && raw.welcomeSubtitle.trim() !== ''
        ? raw.welcomeSubtitle
        : defaults.welcomeSubtitle,
    welcomeTapHint:
      typeof raw.welcomeTapHint === 'string' && raw.welcomeTapHint.trim() !== ''
        ? raw.welcomeTapHint
        : defaults.welcomeTapHint,
    togetherDaysLabel:
      typeof raw.togetherDaysLabel === 'string'
        ? raw.togetherDaysLabel
        : defaults.togetherDaysLabel,
    loveLetterTitle:
      typeof raw.loveLetterTitle === 'string' && raw.loveLetterTitle.trim() !== ''
        ? raw.loveLetterTitle
        : defaults.loveLetterTitle,
    loveLetterBody: typeof raw.loveLetterBody === 'string' ? raw.loveLetterBody : '',
    memoriesTitle:
      typeof raw.memoriesTitle === 'string' && raw.memoriesTitle.trim() !== ''
        ? raw.memoriesTitle
        : defaults.memoriesTitle,
    memoriesSubtitle:
      typeof raw.memoriesSubtitle === 'string' && raw.memoriesSubtitle.trim() !== ''
        ? raw.memoriesSubtitle
        : defaults.memoriesSubtitle,
    photos: normalizePhotoSlots(raw.photos),
    musicTitle: typeof raw.musicTitle === 'string' ? raw.musicTitle : '',
    hasMusic: Boolean(raw.hasMusic),
    finalTitle:
      typeof raw.finalTitle === 'string' && raw.finalTitle.trim() !== ''
        ? raw.finalTitle
        : defaults.finalTitle,
    finalMessage: typeof raw.finalMessage === 'string' ? raw.finalMessage : '',
    finalClosingLine:
      typeof raw.finalClosingLine === 'string' && raw.finalClosingLine.trim() !== ''
        ? raw.finalClosingLine
        : defaults.finalClosingLine,
    hasFinalImage: Boolean(raw.hasFinalImage),
    finalImageFileName:
      typeof raw.finalImageFileName === 'string' ? raw.finalImageFileName : undefined,
  };
}

export function splitPreservedParagraphs(text: string): string[] {
  if (!text || text.trim() === '') {
    return [];
  }
  return text.replace(/\r\n/g, '\n').split(/\n{2,}/);
}

export function getNextPage(current: PageId): PageId {
  if (current === 1) return 2;
  if (current === 2) return 3;
  if (current === 3) return 4;
  return 1;
}

export function getPreviousPage(current: PageId): PageId {
  if (current === 4) return 3;
  if (current === 3) return 2;
  if (current === 2) return 1;
  return 1;
}

export function parseInitialPageFromSearch(search: string): PageId {
  const params = new URLSearchParams(search);
  const pageParam = params.get('page');
  if (pageParam === '2') return 2;
  if (pageParam === '3') return 3;
  if (pageParam === '4') return 4;
  if (params.get('autostart') === '1') return 2;
  return 1;
}

export function isValidImageFile(file: { type?: string; name?: string } | null | undefined): boolean {
  if (!file) return false;
  if (file.type && file.type.startsWith('image/')) return true;
  if (file.name) {
    return /\.(png|jpe?g|gif|webp|avif|bmp|svg)$/i.test(file.name);
  }
  return false;
}

export function isValidAudioFile(file: { type?: string; name?: string } | null | undefined): boolean {
  if (!file) return false;
  if (file.type && file.type.startsWith('audio/')) return true;
  if (file.name) {
    return /\.(mp3|wav|m4a|ogg|aac|flac|opus|webm)$/i.test(file.name);
  }
  return false;
}

export function countUploadedPhotos(photos: GalleryPhotoSlot[]): number {
  return photos.filter((slot) => slot.hasMedia).length;
}
