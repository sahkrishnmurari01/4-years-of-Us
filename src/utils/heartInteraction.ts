import type { PageId } from '../types/anniversary';

export type CelebrationIntensity = 'standard' | 'grand';

export interface CelebrationBurstConfig {
  id: number;
  intensity: CelebrationIntensity;
  durationMs: number;
  particleCount: number;
}

export const HEART_TRANSITION_LOCK_MS = 600;

export function canTriggerHeartTransition(isTransitioning: boolean): boolean {
  return !isTransitioning;
}

export function shouldStartMusicOnHeartClick(params: {
  page: PageId;
  hasMusic: boolean;
  isAlreadyPlaying: boolean;
  userPaused: boolean;
  isTransitioning: boolean;
}): boolean {
  const { page, hasMusic, isAlreadyPlaying, userPaused, isTransitioning } = params;
  if (isTransitioning) return false;
  if (page !== 1) return false;
  if (!hasMusic) return false;
  if (isAlreadyPlaying) return false;
  if (userPaused) return false;
  return true;
}

export function getCelebrationBurstConfig(
  page: PageId,
  burstId: number
): CelebrationBurstConfig {
  if (page === 3) {
    return {
      id: burstId,
      intensity: 'grand',
      durationMs: 3000,
      particleCount: 115,
    };
  }

  return {
    id: burstId,
    intensity: 'standard',
    durationMs: 2400,
    particleCount: 55,
  };
}
