import React from 'react';

interface HeartNavButtonProps {
  onClick: () => void;
  label: string;
  ariaLabel: string;
  size?: 'lg' | 'md';
  testId?: string;
  disabled?: boolean;
}

export const HeartNavButton: React.FC<HeartNavButtonProps> = ({
  onClick,
  label,
  ariaLabel,
  size = 'md',
  testId,
  disabled = false,
}) => {
  const isLarge = size === 'lg';

  return (
    <div className="flex flex-col items-center gap-3">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={ariaLabel}
        data-testid={testId}
        className={`group relative inline-flex items-center justify-center rounded-full touch-manipulation select-none transition-transform duration-200 hover:scale-105 active:scale-95 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#E65C7B]/40 cursor-pointer ${
          isLarge ? 'h-28 w-28 sm:h-32 sm:w-32' : 'h-20 w-20 sm:h-24 sm:w-24'
        }`}
      >
        {/* Warm rose aura behind the sticker heart */}
        <span
          aria-hidden="true"
          className="absolute -inset-3 rounded-full transition-opacity duration-300 group-hover:opacity-100 opacity-85"
          style={{
            background:
              'radial-gradient(circle, rgba(247,168,190,0.55) 0%, rgba(247,168,190,0) 70%)',
          }}
        />

        {/* Cozy sticker badge matching reference icon style */}
        <span
          className={`relative flex items-center justify-center rounded-full bg-white/95 border-2 border-[#7A4A38]/25 shadow-[0_14px_30px_-8px_rgba(214,83,115,0.42)] transition-shadow duration-200 group-hover:shadow-[0_18px_36px_-6px_rgba(214,83,115,0.55)] ${
            isLarge ? 'h-24 w-24 sm:h-28 sm:w-28' : 'h-16 w-16 sm:h-20 sm:w-20'
          }`}
        >
          <svg
            viewBox="0 0 32 32"
            aria-hidden="true"
            className={`animate-heartbeat drop-shadow-[0_4px_10px_rgba(230,92,123,0.35)] ${
              isLarge ? 'w-14 h-14 sm:w-16 sm:h-16' : 'w-9 h-9 sm:w-11 sm:h-11'
            }`}
          >
            <defs>
              <linearGradient id={`heartGrad-${size}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FF7A99" />
                <stop offset="55%" stopColor="#EB5377" />
                <stop offset="100%" stopColor="#D63B62" />
              </linearGradient>
            </defs>
            <path
              d="M16 28.4C15.5 28.4 15 28.2 14.6 27.9C9.1 23.2 3.2 17.8 3.2 11.4C3.2 7.1 6.5 3.8 10.6 3.8C12.9 3.8 14.9 4.9 16 6.6C17.1 4.9 19.1 3.8 21.4 3.8C25.5 3.8 28.8 7.1 28.8 11.4C28.8 17.8 22.9 23.2 17.4 27.9C17 28.2 16.5 28.4 16 28.4Z"
              fill={`url(#heartGrad-${size})`}
              stroke="#7A4A38"
              strokeWidth="1.2"
            />
            {/* Soft glossy highlight */}
            <path
              d="M9.6 8.2C8.2 8.8 7.4 10.1 7.4 11.6"
              stroke="#FFFFFF"
              strokeWidth="1.6"
              strokeLinecap="round"
              opacity="0.7"
              fill="none"
            />
          </svg>
        </span>
      </button>

      <span className="text-sm sm:text-base font-medium text-[#6B463C] text-center tracking-wide">
        {label}
      </span>
    </div>
  );
};
