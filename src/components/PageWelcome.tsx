import React from 'react';
import type { AnniversaryConfig } from '../types/anniversary';
import { HeartNavButton } from './HeartNavButton';

interface PageWelcomeProps {
  config: AnniversaryConfig;
  onBeginStory: () => void;
  isTransitioning?: boolean;
}

export const PageWelcome: React.FC<PageWelcomeProps> = ({
  config,
  onBeginStory,
  isTransitioning = false,
}) => {
  return (
    <section
      aria-label="Welcome"
      className="animate-page-enter relative z-10 min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center px-5 py-12 text-center"
    >
      <div className="w-full max-w-2xl mx-auto flex flex-col items-center gap-6 sm:gap-8">
        {/* Reference-inspired cozy wooden/cream keepsake plaque */}
        {config.togetherDaysLabel.trim() !== '' && (
          <div className="inline-flex items-center gap-2.5 px-5 py-2 rounded-2xl bg-[#FFFDF9]/90 border-2 border-[#B97B56]/40 shadow-[0_8px_20px_-8px_rgba(122,74,56,0.22)]">
            <span className="text-xs sm:text-sm font-semibold tracking-wide text-[#6B463C] tabular-nums">
              {config.togetherDaysLabel}
            </span>
          </div>
        )}

        {/* Couple Names + Heart Centerpiece */}
        <div className="flex flex-col items-center gap-5 sm:gap-6">
          <h1 className="font-serif text-4xl sm:text-6xl md:text-7xl font-bold tracking-[0.06em] text-[#4B2E26] leading-tight text-balance">
            {config.partnerOneName}
          </h1>

          <div className="py-1">
            <HeartNavButton
              onClick={onBeginStory}
              label={config.welcomeTapHint}
              ariaLabel="Tap the heart to begin our story"
              size="lg"
              testId="welcome-heart-btn"
              disabled={isTransitioning}
            />
          </div>

          <p className="font-serif text-4xl sm:text-6xl md:text-7xl font-bold tracking-[0.06em] text-[#4B2E26] leading-tight text-balance">
            {config.partnerTwoName}
          </p>
        </div>

        {/* Romantic Subtitle with soft blush highlight */}
        <p className="max-w-lg font-serif italic text-base sm:text-2xl text-[#6E4940] leading-relaxed text-balance px-2">
          <span className="highlight-ribbon">{config.welcomeSubtitle}</span>
        </p>
      </div>
    </section>
  );
};
