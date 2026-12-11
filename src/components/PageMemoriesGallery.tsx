import React from 'react';
import { ArrowLeft, ImagePlus } from 'lucide-react';
import type { AnniversaryConfig, GalleryPhotoSlot } from '../types/anniversary';
import { isValidImageFile } from '../utils/anniversaryState';
import { HeartNavButton } from './HeartNavButton';

interface PageMemoriesGalleryProps {
  config: AnniversaryConfig;
  photoUrls: Array<string | null>;
  onUploadPhoto: (index: number, file: File) => void;
  onSelectPhotoForLightbox: (index: number) => void;
  onBack: () => void;
  onNext: () => void;
  isTransitioning?: boolean;
}

const TAPE_COLORS = [
  'bg-[#FAD1DF]/85',
  'bg-[#EAD6F7]/85',
  'bg-[#FCEAB8]/90',
];

function getTiltClass(index: number): string {
  const tilts = [
    'lg:-rotate-1',
    'lg:rotate-1',
    'lg:-rotate-[0.6deg]',
    'lg:rotate-[1.2deg]',
    'lg:-rotate-[1.1deg]',
    'lg:rotate-[0.8deg]',
    'lg:-rotate-[0.7deg]',
    'lg:rotate-1',
    'lg:-rotate-[1.2deg]',
    'lg:rotate-[0.6deg]',
  ];
  return tilts[index % tilts.length];
}

function getFrameClasses(slot: GalleryPhotoSlot): string {
  if (slot.frameStyle === 'polaroid') {
    return 'bg-[#FFFDF9] p-3 sm:p-3.5 pb-6 rounded-xl border border-[#E8D5CB] shadow-[0_12px_30px_-10px_rgba(122,74,56,0.2)]';
  }
  if (slot.frameStyle === 'scrapbook') {
    return 'bg-[#FFF9F4] p-3.5 sm:p-4 rounded-2xl border-2 border-[#EBD2C7] shadow-[0_12px_30px_-10px_rgba(162,92,114,0.18)]';
  }
  return 'bg-white/85 backdrop-blur-md p-3.5 sm:p-4 rounded-2xl border border-[#EAD4DC] shadow-[0_12px_30px_-10px_rgba(130,84,112,0.16)]';
}

export const PageMemoriesGallery: React.FC<PageMemoriesGalleryProps> = ({
  config,
  photoUrls,
  onUploadPhoto,
  onSelectPhotoForLightbox,
  onBack,
  onNext,
  isTransitioning = false,
}) => {
  const handleFileChange = (
    index: number,
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (file && isValidImageFile(file)) {
      onUploadPhoto(index, file);
    }
    event.target.value = '';
  };

  const titleWords = config.memoriesTitle.trim().split(/\s+/);
  const lastWord = titleWords.length > 1 ? titleWords.pop() : '';
  const leadingWords = titleWords.join(' ');

  return (
    <section
      aria-label="Our Beautiful Memories"
      className="animate-page-enter relative z-10 min-h-[calc(100vh-4rem)] px-4 sm:px-8 pt-20 pb-16"
    >
      <div className="w-full max-w-6xl mx-auto flex flex-col items-center gap-10">
        {/* Top Row Back Button */}
        <div className="w-full flex items-center justify-start">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl text-sm font-medium text-[#6B463C] hover:text-[#4B2E26] hover:bg-white/65 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
        </div>

        {/* Heading */}
        <header className="text-center space-y-3 max-w-2xl">
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-[#4B2E26] tracking-tight text-balance">
            {leadingWords ? `${leadingWords} ` : ''}
            {lastWord && (
              <span className="highlight-ribbon highlight-ribbon-lavender">
                {lastWord}
              </span>
            )}
          </h1>
          <p className="font-serif italic text-base sm:text-xl text-[#7C584E]">
            {config.memoriesSubtitle}
          </p>
        </header>

        {/* Exactly 10 Memory Photo Slots in a responsive scrapbook/polaroid grid */}
        <div
          data-testid="memories-grid"
          className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7 sm:gap-8 items-start"
        >
          {config.photos.slice(0, 10).map((slot, idx) => {
            const url = photoUrls[idx];
            const slotNumber = String(idx + 1).padStart(2, '0');
            const tapeClass = TAPE_COLORS[idx % TAPE_COLORS.length];

            return (
              <div
                key={slot.index}
                style={{ animationDelay: `${Math.min(idx * 45, 320)}ms` }}
                className={`animate-paper-unfold relative group transition-transform duration-300 hover:rotate-0 hover:-translate-y-1.5 ${getTiltClass(
                  idx
                )} ${idx === 9 ? 'lg:col-start-2' : ''}`}
              >
                {/* Scrapbook Washi Tape Corner Accents */}
                {slot.frameStyle === 'scrapbook' && (
                  <>
                    <span
                      aria-hidden="true"
                      className={`absolute -top-2.5 left-5 z-20 h-5 w-14 -rotate-6 rounded-sm ${tapeClass} border border-[#7A4A38]/10 shadow-xs`}
                    />
                    <span
                      aria-hidden="true"
                      className={`absolute -top-2.5 right-5 z-20 h-5 w-14 rotate-6 rounded-sm ${tapeClass} border border-[#7A4A38]/10 shadow-xs`}
                    />
                  </>
                )}

                <div
                  data-testid={`memory-slot-${idx}`}
                  className={`relative overflow-hidden ${getFrameClasses(slot)}`}
                >
                  {url ? (
                    <button
                      type="button"
                      onClick={() => onSelectPhotoForLightbox(idx)}
                      aria-label={
                        slot.caption
                          ? `View memory ${slotNumber}: ${slot.caption}`
                          : `View memory ${slotNumber} in lightbox`
                      }
                      className="block w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C7B] rounded-lg"
                    >
                      <div className="w-full rounded-lg overflow-hidden flex items-center justify-center">
                        <img
                          src={url}
                          alt={slot.caption || `Anniversary memory ${slotNumber}`}
                          referrerPolicy="no-referrer"
                          className="w-auto max-w-full h-auto max-h-[380px] object-contain rounded-lg transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                      </div>
                    </button>
                  ) : (
                    <label className="flex flex-col items-center justify-center gap-3 min-h-[240px] rounded-xl border-2 border-dashed border-[#DFC3B8] bg-[#FFFDF9]/80 hover:bg-[#FFF5F7] hover:border-[#E65C7B]/60 transition-colors cursor-pointer p-6 text-center">
                      <input
                        type="file"
                        accept="image/*,.jpg,.jpeg,.png,.webp,.gif,.heic"
                        aria-label={`Upload photo for memory ${slotNumber}`}
                        onChange={(e) => handleFileChange(idx, e)}
                        className="sr-only"
                      />
                      <span className="h-12 w-12 rounded-2xl bg-[#FAD1DF]/55 text-[#B43F61] flex items-center justify-center">
                        <ImagePlus className="w-6 h-6" />
                      </span>
                      <div className="space-y-1">
                        <p className="font-serif text-base font-semibold text-[#4B2E26]">
                          Memory {slotNumber}
                        </p>
                        <p className="text-xs text-[#8C685D]">
                          Tap to upload a photograph from your device
                        </p>
                      </div>
                    </label>
                  )}

                  {/* Footer / Caption row inside Polaroid / Card */}
                  <div className="mt-3.5 px-1 flex items-center justify-between gap-2 min-h-[24px]">
                    <p
                      className={`font-serif text-sm sm:text-base leading-snug ${
                        slot.caption
                          ? 'text-[#4B2E26]'
                          : 'italic text-[#A48378] text-xs sm:text-sm'
                      }`}
                    >
                      {slot.caption ||
                        (url ? `Memory ${slotNumber}` : 'Optional caption')}
                    </p>
                    {slot.frameStyle === 'postcard' && (
                      <span
                        aria-hidden="true"
                        className="shrink-0 text-[11px] font-medium text-[#B0897D] tabular-nums"
                      >
                        #{slotNumber}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Heart Navigation Button */}
        <div className="pt-6 pb-4">
          <HeartNavButton
            onClick={onNext}
            label="One Last Surprise ❤️"
            ariaLabel="Open Final Surprise"
            size="md"
            testId="gallery-next-btn"
            disabled={isTransitioning}
          />
        </div>
      </div>
    </section>
  );
};
