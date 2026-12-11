import React from 'react';
import { ArrowLeft, ImagePlus, PenLine, RotateCcw } from 'lucide-react';
import type { AnniversaryConfig, StudioTab } from '../types/anniversary';
import {
  isValidImageFile,
  splitPreservedParagraphs,
} from '../utils/anniversaryState';

interface PageFinalSurpriseProps {
  config: AnniversaryConfig;
  finalImageUrl: string | null;
  onUploadFinalImage: (file: File) => void;
  onOpenFinalLightbox: () => void;
  onBack: () => void;
  onReplay: () => void;
  onOpenStudioTab: (tab: StudioTab) => void;
}

export const PageFinalSurprise: React.FC<PageFinalSurpriseProps> = ({
  config,
  finalImageUrl,
  onUploadFinalImage,
  onOpenFinalLightbox,
  onBack,
  onReplay,
  onOpenStudioTab,
}) => {
  const paragraphs = splitPreservedParagraphs(config.finalMessage);
  const hasMessage = paragraphs.length > 0;

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && isValidImageFile(file)) {
      onUploadFinalImage(file);
    }
    event.target.value = '';
  };

  return (
    <section
      aria-label="Final Surprise"
      className="animate-page-enter relative z-10 min-h-[calc(100vh-4rem)] px-4 sm:px-6 pt-20 pb-20"
    >
      <div className="w-full max-w-3xl mx-auto flex flex-col items-center gap-8 sm:gap-10">
        {/* Back link */}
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
        <header className="text-center">
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-[#4B2E26] tracking-tight">
            <span className="highlight-ribbon highlight-ribbon-butter">
              {config.finalTitle}
            </span>
          </h1>
        </header>

        {/* Large Romantic Final Photograph Frame */}
        <div
          className={`animate-paper-unfold relative ${
            finalImageUrl ? 'w-fit max-w-full mx-auto' : 'w-full'
          }`}
        >
          <div
            aria-hidden="true"
            className="absolute -inset-3 rounded-[2.25rem] opacity-75"
            style={{
              background:
                'radial-gradient(circle at center, rgba(250,209,223,0.65) 0%, rgba(252,234,184,0.35) 55%, rgba(234,214,247,0) 78%)',
            }}
          />
          <div className="relative bg-[#FFFDF9]/95 p-3 sm:p-5 rounded-3xl border-2 border-[#ECCFD8] shadow-[0_20px_50px_-14px_rgba(195,90,118,0.24)]">
            {finalImageUrl ? (
              <button
                type="button"
                onClick={onOpenFinalLightbox}
                aria-label="View final surprise photograph in full screen"
                className="block max-w-full rounded-2xl overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C7B]"
              >
                <img
                  src={finalImageUrl}
                  alt="Final anniversary surprise"
                  referrerPolicy="no-referrer"
                  className="block w-auto max-w-full h-auto max-h-[540px] object-contain mx-auto rounded-xl"
                />
              </button>
            ) : (
              <label className="flex flex-col items-center justify-center gap-3 min-h-[280px] sm:min-h-[340px] rounded-2xl border-2 border-dashed border-[#DFC3B8] bg-[#FFF8F3] hover:bg-[#FFF2F6] hover:border-[#E65C7B]/60 transition-colors cursor-pointer p-8 text-center">
                <input
                  type="file"
                  accept="image/*,.jpg,.jpeg,.png,.webp,.gif,.heic"
                  aria-label="Upload final surprise photograph"
                  onChange={handleFileChange}
                  className="sr-only"
                />
                <span className="h-14 w-14 rounded-2xl bg-[#FAD1DF]/65 text-[#B43F61] flex items-center justify-center">
                  <ImagePlus className="w-7 h-7" />
                </span>
                <div className="space-y-1.5 max-w-sm">
                  <p className="font-serif text-lg font-semibold text-[#4B2E26]">
                    Attach Your Final Photograph
                  </p>
                  <p className="text-xs sm:text-sm text-[#8C685D]">
                    Tap here to select your favorite photograph from your device, or
                    upload it in the Customization Studio.
                  </p>
                </div>
              </label>
            )}
          </div>
        </div>

        {/* Editable Final Message Card */}
        <article className="w-full bg-white/85 backdrop-blur-md rounded-3xl border border-[#EAD5CC] shadow-[0_14px_38px_-14px_rgba(143,82,92,0.16)] px-6 py-8 sm:px-10 sm:py-10">
          {hasMessage ? (
            <div
              data-testid="final-message-content"
              className="space-y-5 font-serif text-lg sm:text-xl leading-relaxed text-[#4B2E26] text-center sm:text-left"
            >
              {paragraphs.map((paragraph, idx) => (
                <p key={idx} className="whitespace-pre-wrap break-words">
                  {paragraph}
                </p>
              ))}
            </div>
          ) : (
            <div
              data-testid="final-message-placeholder"
              className="py-4 text-center flex flex-col items-center gap-3 max-w-md mx-auto"
            >
              <p className="font-serif italic text-lg sm:text-xl text-[#6B463C]">
                Write your final message here...
              </p>
              <p className="text-sm text-[#7C584E] leading-relaxed">
                Add your closing note for Avantika &amp; Gunjan inside the
                Customization Studio.
              </p>
              <button
                type="button"
                onClick={() => onOpenStudioTab('final')}
                className="mt-1 inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#E65C7B] text-white text-sm font-semibold shadow-sm hover:bg-[#D64969] transition-colors cursor-pointer whitespace-nowrap"
              >
                <PenLine className="w-4 h-4" />
                <span>Write Final Message</span>
              </button>
            </div>
          )}
        </article>

        {/* Closing Line & Replay Button */}
        <footer className="pt-2 flex flex-col items-center gap-6 text-center">
          <p className="font-serif text-2xl sm:text-4xl font-bold text-[#C94162] tracking-tight text-balance">
            {config.finalClosingLine}
          </p>

          <button
            type="button"
            onClick={onReplay}
            data-testid="replay-story-btn"
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-2xl bg-white/90 border border-[#DFC7BD] text-sm font-semibold text-[#5C3A31] shadow-sm hover:bg-white hover:border-[#C94162]/40 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Replay Our Story</span>
          </button>
        </footer>
      </div>
    </section>
  );
};
