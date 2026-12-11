import React from 'react';

const FLOATING_ELEMENTS = [
  { id: 1, left: '8%', top: '18%', delay: '0s', duration: '7.5s', size: 15, kind: 'heart' as const },
  { id: 2, left: '19%', top: '72%', delay: '1.4s', duration: '8.2s', size: 13, kind: 'petal' as const },
  { id: 3, left: '84%', top: '20%', delay: '0.8s', duration: '6.8s', size: 16, kind: 'sparkle' as const },
  { id: 4, left: '90%', top: '65%', delay: '2.2s', duration: '8.6s', size: 14, kind: 'heart' as const },
  { id: 5, left: '12%', top: '44%', delay: '2.9s', duration: '7.8s', size: 14, kind: 'sparkle' as const },
  { id: 6, left: '76%', top: '82%', delay: '1.1s', duration: '9s', size: 15, kind: 'petal' as const },
  { id: 7, left: '34%', top: '12%', delay: '3.2s', duration: '8.4s', size: 12, kind: 'heart' as const },
  { id: 8, left: '64%', top: '14%', delay: '0.4s', duration: '7.2s', size: 13, kind: 'petal' as const },
];

export const AmbientBackdrop: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0"
    >
      {/* Soft warm pastel corner glows matching the reference illustration */}
      <div
        className="absolute -top-32 -left-24 h-[420px] w-[420px] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(251,227,203,0.65) 0%, rgba(251,227,203,0) 70%)',
        }}
      />
      <div
        className="absolute top-1/3 -right-28 h-[380px] w-[380px] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(250,214,226,0.62) 0%, rgba(250,214,226,0) 70%)',
        }}
      />
      <div
        className="absolute -bottom-32 left-1/4 h-[360px] w-[360px] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(239,224,251,0.52) 0%, rgba(239,224,251,0) 70%)',
        }}
      />

      {/* Subtle dotted decorative path reminiscent of the reference art */}
      <svg
        className="hidden md:block absolute right-[6%] top-[16%] w-44 h-44 text-[#9B6E5C]/25"
        viewBox="0 0 180 180"
        fill="none"
      >
        <path
          d="M20 150 C 55 145, 70 95, 110 85 C 145 76, 152 38, 162 18"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray="2 12"
        />
      </svg>

      {/* Subtle floating hearts, rose petals & sparkles */}
      {FLOATING_ELEMENTS.map((item) => (
        <div
          key={item.id}
          style={{
            left: item.left,
            top: item.top,
            animationDelay: item.delay,
            animationDuration: item.duration,
          }}
          className={
            item.kind === 'sparkle'
              ? 'absolute animate-twinkle'
              : 'absolute animate-gentle-float'
          }
        >
          {item.kind === 'heart' && (
            <svg
              width={item.size}
              height={item.size}
              viewBox="0 0 24 24"
              fill="#F07A96"
              className="opacity-45"
            >
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
          )}
          {item.kind === 'petal' && (
            <svg
              width={item.size}
              height={item.size}
              viewBox="0 0 24 24"
              fill="#F6B8CA"
              className="opacity-55"
            >
              <path d="M12 2C7 6 4 11 6 16c1.5 3.5 5 5 8 4 4-1.3 6-6 4-10.5C16.5 6 14 3.5 12 2z" />
            </svg>
          )}
          {item.kind === 'sparkle' && (
            <svg
              width={item.size + 4}
              height={item.size + 4}
              viewBox="0 0 24 24"
              fill="#F8D66D"
              stroke="#8B5A3C"
              strokeWidth="1.2"
              className="opacity-70"
            >
              <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" />
            </svg>
          )}
        </div>
      ))}
    </div>
  );
};
