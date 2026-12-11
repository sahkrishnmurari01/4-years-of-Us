import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HEART_TRANSITION_LOCK_MS,
  canTriggerHeartTransition,
  getCelebrationBurstConfig,
  shouldStartMusicOnHeartClick,
} from './heartInteraction';

test('canTriggerHeartTransition blocks duplicate clicks while transitioning', () => {
  assert.equal(canTriggerHeartTransition(false), true);
  assert.equal(canTriggerHeartTransition(true), false);
  assert.equal(HEART_TRANSITION_LOCK_MS >= 500, true);
});

test('shouldStartMusicOnHeartClick starts music only on first welcome heart click when not playing or paused', () => {
  assert.equal(
    shouldStartMusicOnHeartClick({
      page: 1,
      hasMusic: true,
      isAlreadyPlaying: false,
      userPaused: false,
      isTransitioning: false,
    }),
    true
  );

  // Never restarts when already playing (e.g. after replay)
  assert.equal(
    shouldStartMusicOnHeartClick({
      page: 1,
      hasMusic: true,
      isAlreadyPlaying: true,
      userPaused: false,
      isTransitioning: false,
    }),
    false
  );

  // Respects user pause
  assert.equal(
    shouldStartMusicOnHeartClick({
      page: 1,
      hasMusic: true,
      isAlreadyPlaying: false,
      userPaused: true,
      isTransitioning: false,
    }),
    false
  );

  // Subsequent heart buttons never start/restart music
  assert.equal(
    shouldStartMusicOnHeartClick({
      page: 2,
      hasMusic: true,
      isAlreadyPlaying: false,
      userPaused: false,
      isTransitioning: false,
    }),
    false
  );
  assert.equal(
    shouldStartMusicOnHeartClick({
      page: 3,
      hasMusic: true,
      isAlreadyPlaying: false,
      userPaused: false,
      isTransitioning: false,
    }),
    false
  );

  // Does nothing when no music is uploaded or while transitioning
  assert.equal(
    shouldStartMusicOnHeartClick({
      page: 1,
      hasMusic: false,
      isAlreadyPlaying: false,
      userPaused: false,
      isTransitioning: false,
    }),
    false
  );
  assert.equal(
    shouldStartMusicOnHeartClick({
      page: 1,
      hasMusic: true,
      isAlreadyPlaying: false,
      userPaused: false,
      isTransitioning: true,
    }),
    false
  );
});

test('getCelebrationBurstConfig returns 2-3s bursts with a bigger grand celebration for the final heart button', () => {
  const welcomeBurst = getCelebrationBurstConfig(1, 1);
  assert.equal(welcomeBurst.intensity, 'standard');
  assert.ok(welcomeBurst.durationMs >= 2000 && welcomeBurst.durationMs <= 3000);

  const letterBurst = getCelebrationBurstConfig(2, 2);
  assert.equal(letterBurst.intensity, 'standard');
  assert.ok(letterBurst.durationMs >= 2000 && letterBurst.durationMs <= 3000);

  const finalHeartBurst = getCelebrationBurstConfig(3, 3);
  assert.equal(finalHeartBurst.intensity, 'grand');
  assert.ok(finalHeartBurst.durationMs >= 2500 && finalHeartBurst.durationMs <= 3200);
  assert.ok(finalHeartBurst.particleCount > welcomeBurst.particleCount);
});
