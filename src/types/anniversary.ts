export type PageId = 1 | 2 | 3 | 4;

export type PhotoFrameStyle = 'polaroid' | 'scrapbook' | 'postcard';

export interface GalleryPhotoSlot {
  index: number;
  caption: string;
  frameStyle: PhotoFrameStyle;
  hasMedia: boolean;
  fileName?: string;
}

export interface AnniversaryConfig {
  partnerOneName: string;
  partnerTwoName: string;
  welcomeSubtitle: string;
  welcomeTapHint: string;
  togetherDaysLabel: string;
  loveLetterTitle: string;
  loveLetterBody: string;
  memoriesTitle: string;
  memoriesSubtitle: string;
  photos: GalleryPhotoSlot[];
  musicTitle: string;
  hasMusic: boolean;
  finalTitle: string;
  finalMessage: string;
  finalClosingLine: string;
  hasFinalImage: boolean;
  finalImageFileName?: string;
}

export interface MediaAssetUrls {
  photoUrls: Array<string | null>;
  finalImageUrl: string | null;
  musicUrl: string | null;
}

export type StudioTab =
  | 'welcome'
  | 'letter'
  | 'memories'
  | 'music'
  | 'final'
  | 'publish';
