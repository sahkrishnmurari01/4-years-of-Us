import React, { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

export interface LightboxItem {
  url: string;
  caption?: string;
  label?: string;
}

interface LightboxModalProps {
  items: LightboxItem[];
  activeIndex: number | null;
  onClose: () => void;
  onNavigate: (newIndex: number) => void;
}

export const LightboxModal: React.FC<LightboxModalProps> = ({
  items,
  activeIndex,
  onClose,
  onNavigate,
}) => {
  useEffect(() => {
    if (activeIndex === null) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      } else if (event.key === 'ArrowLeft' && items.length > 1) {
        onNavigate((activeIndex - 1 + items.length) % items.length);
      } else if (event.key === 'ArrowRight' && items.length > 1) {
        onNavigate((activeIndex + 1) % items.length);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, items.length, onClose, onNavigate]);

  if (activeIndex === null || !items[activeIndex]) {
    return null;
  }

  const current = items[activeIndex];
  const hasMultiple = items.length > 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Photo lightbox"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A1713]/90 p-4 sm:p-8"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close lightbox"
        className="fixed top-4 right-4 sm:top-6 sm:right-6 z-50 h-11 w-11 rounded-full bg-white/90 text-[#4B2E26] hover:bg-white shadow-lg flex items-center justify-center transition-colors cursor-pointer"
      >
        <X className="w-5 h-5" />
      </button>

      {hasMultiple && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onNavigate((activeIndex - 1 + items.length) % items.length);
          }}
          aria-label="Previous photo"
          className="fixed left-3 sm:left-6 top-1/2 -translate-y-1/2 z-50 h-11 w-11 rounded-full bg-white/90 text-[#4B2E26] hover:bg-white shadow-lg flex items-center justify-center transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
      )}

      {hasMultiple && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onNavigate((activeIndex + 1) % items.length);
          }}
          aria-label="Next photo"
          className="fixed right-3 sm:right-6 top-1/2 -translate-y-1/2 z-50 h-11 w-11 rounded-full bg-white/90 text-[#4B2E26] hover:bg-white shadow-lg flex items-center justify-center transition-colors cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      )}

      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-w-4xl w-full flex flex-col items-center gap-4"
      >
        <div className="bg-[#FFFDF9] p-2.5 sm:p-4 rounded-2xl shadow-2xl border border-white/40 max-w-full">
          <img
            src={current.url}
            alt={current.caption || current.label || 'Expanded memory'}
            referrerPolicy="no-referrer"
            className="max-h-[75vh] w-auto max-w-full object-contain rounded-xl mx-auto"
          />
        </div>

        {(current.caption || current.label) && (
          <div className="px-5 py-2.5 rounded-2xl bg-[#FFFDF9]/95 text-[#4B2E26] shadow-lg text-center max-w-xl">
            {current.caption && (
              <p className="font-serif text-base sm:text-lg leading-snug">
                {current.caption}
              </p>
            )}
            {current.label && (
              <p className="text-xs text-[#8C685D] mt-0.5 tabular-nums">
                {current.label}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
