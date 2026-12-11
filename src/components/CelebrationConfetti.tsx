import React, { useEffect, useRef } from 'react';
import type { CelebrationBurstConfig } from '../utils/heartInteraction';

interface CelebrationConfettiProps {
  burst: CelebrationBurstConfig | null;
  onComplete: (burstId: number) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vr: number;
  shape: 'ribbon' | 'circle' | 'heart';
  alpha: number;
  gravity: number;
  drag: number;
}

const STANDARD_PALETTE = [
  '#E65C7B',
  '#F596AE',
  '#FAD1DF',
  '#F8D66D',
  '#EAD6F7',
  '#FFFDF9',
];

const GRAND_PALETTE = [
  '#E65C7B',
  '#D94164',
  '#F596AE',
  '#FAD1DF',
  '#F8D66D',
  '#EAD6F7',
  '#FFB899',
  '#FFFDF9',
];

function drawHeart(
  ctx: CanvasRenderingContext2D,
  size: number
): void {
  const s = size * 0.65;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.35);
  ctx.bezierCurveTo(-s, -s * 0.35, -s * 0.55, -s * 1.15, 0, -s * 0.45);
  ctx.bezierCurveTo(s * 0.55, -s * 1.15, s, -s * 0.35, 0, s * 0.35);
  ctx.closePath();
  ctx.fill();
}

export const CelebrationConfetti: React.FC<CelebrationConfettiProps> = ({
  burst,
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!burst) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      const timer = window.setTimeout(() => {
        onCompleteRef.current(burst.id);
      }, 600);
      return () => window.clearTimeout(timer);
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = window.innerWidth;
    let height = window.innerHeight;

    const syncSize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    syncSize();
    window.addEventListener('resize', syncSize);

    const isGrand = burst.intensity === 'grand';
    const palette = isGrand ? GRAND_PALETTE : STANDARD_PALETTE;
    const particles: Particle[] = [];

    const spawnWave = (
      originX: number,
      originY: number,
      count: number,
      angleCenter: number,
      spread: number,
      speedMin: number,
      speedMax: number
    ) => {
      for (let i = 0; i < count; i++) {
        const angle = angleCenter + (Math.random() - 0.5) * spread;
        const speed = speedMin + Math.random() * (speedMax - speedMin);
        const roll = Math.random();
        const shape: Particle['shape'] = isGrand
          ? roll < 0.45
            ? 'heart'
            : roll < 0.8
              ? 'ribbon'
              : 'circle'
          : roll < 0.3
            ? 'heart'
            : roll < 0.75
              ? 'ribbon'
              : 'circle';

        particles.push({
          x: originX + (Math.random() - 0.5) * 26,
          y: originY + (Math.random() - 0.5) * 18,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: isGrand ? 7 + Math.random() * 8 : 6 + Math.random() * 6,
          color: palette[Math.floor(Math.random() * palette.length)],
          rotation: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.16,
          shape,
          alpha: 1,
          gravity: isGrand ? 0.14 + Math.random() * 0.08 : 0.16 + Math.random() * 0.08,
          drag: 0.985,
        });
      }
    };

    // Initial center-upward celebratory burst
    spawnWave(
      width * 0.5,
      height * (isGrand ? 0.62 : 0.54),
      Math.floor(burst.particleCount * (isGrand ? 0.45 : 1)),
      -Math.PI / 2,
      Math.PI * 0.95,
      isGrand ? 5.5 : 4.5,
      isGrand ? 13 : 10.5
    );

    // Grand final celebration adds left/right romantic cannons & a second heart shower
    let waveTimer1: number | undefined;
    let waveTimer2: number | undefined;

    if (isGrand) {
      waveTimer1 = window.setTimeout(() => {
        spawnWave(
          width * 0.15,
          height * 0.72,
          Math.floor(burst.particleCount * 0.25),
          -Math.PI * 0.36,
          Math.PI * 0.38,
          6,
          12.5
        );
        spawnWave(
          width * 0.85,
          height * 0.72,
          Math.floor(burst.particleCount * 0.25),
          -Math.PI * 0.64,
          Math.PI * 0.38,
          6,
          12.5
        );
      }, 280);

      waveTimer2 = window.setTimeout(() => {
        spawnWave(
          width * 0.5,
          height * 0.22,
          Math.floor(burst.particleCount * 0.25),
          Math.PI / 2,
          Math.PI * 0.9,
          2,
          5.5
        );
      }, 720);
    }

    const startTime = performance.now();
    let rafId = 0;

    const frame = (now: number) => {
      const elapsed = now - startTime;
      const fadeStart = burst.durationMs * 0.68;
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.vr;

        const fadeProgress =
          elapsed > fadeStart
            ? Math.max(0, 1 - (elapsed - fadeStart) / (burst.durationMs - fadeStart))
            : 1;

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha * fadeProgress));
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.shape === 'heart') {
          drawHeart(ctx, p.size * 1.15);
        } else if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.42, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size * 0.5, -p.size * 0.28, p.size, p.size * 0.56);
        }

        ctx.restore();
      }

      if (elapsed < burst.durationMs) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, width, height);
        onCompleteRef.current(burst.id);
      }
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      if (waveTimer1) window.clearTimeout(waveTimer1);
      if (waveTimer2) window.clearTimeout(waveTimer2);
      window.removeEventListener('resize', syncSize);
    };
  }, [burst]);

  if (!burst) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="celebration-confetti"
      data-celebration-intensity={burst.intensity}
      className="pointer-events-none fixed inset-0 z-50"
    />
  );
};
