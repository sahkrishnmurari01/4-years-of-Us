import React from 'react';
import { ArrowLeft, PenLine } from 'lucide-react';
import type { AnniversaryConfig, StudioTab } from '../types/anniversary';
import { splitPreservedParagraphs } from '../utils/anniversaryState';
import { HeartNavButton } from './HeartNavButton';

interface PageLoveLetterProps {
  config: AnniversaryConfig;
  onBack: () => void;
  onNext: () => void;
  onOpenStudioTab: (tab: StudioTab) => void;
  isTransitioning?: boolean;
}

export const PageLoveLetter: React.FC<PageLoveLetterProps> = ({
  config,
  onBack,
  onNext,
  onOpenStudioTab,
  isTransitioning = false,
}) => {
  const paragraphs = splitPreservedParagraphs(config.loveLetterBody);
  const hasLetter = paragraphs.length > 0;

  // Highlight last word of heading with the reference folded ribbon style
  const titleWords = config.loveLetterTitle.trim().split(/\s+/);
  const lastWord = titleWords.length > 1 ? titleWords.pop() : '';
  const leadingWords = titleWords.join(' ');

  return (
    <section
      aria-label="Personal Love Letter"
      className="animate-page-enter relative z-10 min-h-[calc(100vh-4rem)] flex flex-col items-center px-4 sm:px-6 pt-20 pb-16"
    >
      <div className="w-full max-w-3xl mx-auto flex flex-col items-center gap-8">
        {/* Subtle Back Control */}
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
        <header className="text-center space-y-2">
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-[#4B2E26] tracking-tight text-balance">
            {leadingWords ? `${leadingWords} ` : ''}
            {lastWord && <span className="highlight-ribbon">{lastWord}</span>}
          </h1>
        </header>

        {/* Stationery Paper Card with subtle page-opening animation */}
        <article
          className="animate-paper-unfold relative w-full letter-paper rounded-3xl border border-[#E8D2C6] shadow-[0_18px_48px_-14px_rgba(143,82,92,0.18)] px-6 py-9 sm:px-12 sm:py-12"
        >
          {/* Decorative pressed-heart wax seal sticker in top-right */}
          <div
            aria-hidden="true"
            className="absolute -top-4 right-6 sm:right-10 h-12 w-12 rounded-full bg-[#FAD1DF] border-2 border-[#7A4A38]/30 shadow-sm flex items-center justify-center rotate-6"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="#D94B6D">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
          </div>

          {hasLetter ? (
            <div
              data-testid="love-letter-content"
              className="space-y-6 font-serif text-lg sm:text-[1.22rem] leading-[36px] text-[#4B2E26]"
            >
              {paragraphs.map((paragraph, idx) => (
                <p key={idx} className="whitespace-pre-wrap break-words">
                  {paragraph}
                </p>
              ))}
            </div>
          ) : (
            <div
              data-testid="love-letter-placeholder"
              className="py-8 text-center flex flex-col items-center gap-4 max-w-lg mx-auto"
            >
              <p className="font-serif italic text-xl sm:text-2xl text-[#6B463C]">
                Insert your personal love letter here...
              </p>
              <p className="text-sm sm:text-base text-[#7C584E] leading-relaxed">
                This stationery keepsake is ready for your own heartfelt words. Open
                the Customization Studio anytime to write multiple paragraphs—all line
                breaks and spacing will be preserved.
              </p>
              <button
                type="button"
                onClick={() => onOpenStudioTab('letter')}
                className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#E65C7B] text-white text-sm font-semibold shadow-sm hover:bg-[#D64969] transition-colors cursor-pointer whitespace-nowrap"
              >
                <PenLine className="w-4 h-4" />
                <span>Write Love Letter</span>
              </button>
            </div>
          )}
        </article>

        {/* Bottom Heart Navigation Button */}
        <div className="pt-4 pb-4">
          <HeartNavButton
            onClick={onNext}
            label="There's More Waiting For You ❤️"
            ariaLabel="Continue to Our Memories Gallery"
            size="md"
            testId="letter-next-btn"
            disabled={isTransitioning}
          />
        </div>
      </div>
    </section>
  );
};
