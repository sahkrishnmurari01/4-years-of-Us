import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultConfig } from './anniversaryState';
import {
  base64ChunksToBlob,
  buildShareUrl,
  buildWhatsAppShareUrl,
  clampConfigForCloud,
  generateShareId,
  isValidShareIdFormat,
  parseShareIdFromSearch,
  splitBase64IntoChunks,
} from './cloudShareHelpers';

test('parseShareIdFromSearch validates and extracts ?s= share IDs', () => {
  assert.equal(parseShareIdFromSearch('?s=abc123XYZ_98765'), 'abc123XYZ_98765');
  assert.equal(parseShareIdFromSearch('?page=2&s=MyShareToken_01'), 'MyShareToken_01');
  assert.equal(parseShareIdFromSearch('?s=short'), null);
  assert.equal(parseShareIdFromSearch('?s=bad$chars!12345'), null);
  assert.equal(parseShareIdFromSearch(''), null);
});

test('generateShareId creates URL-safe capability tokens', () => {
  const id = generateShareId();
  assert.equal(id.length, 22);
  assert.equal(isValidShareIdFormat(id), true);
});

test('buildShareUrl and buildWhatsAppShareUrl format links properly', () => {
  const shareUrl = buildShareUrl('https://example.vercel.app/', '/4-years-of-Us/', 'AbCdEf123456');
  assert.equal(shareUrl, 'https://example.vercel.app/4-years-of-Us/?s=AbCdEf123456');

  const waUrl = buildWhatsAppShareUrl(shareUrl, 'AVANTIKA', 'GUNJAN');
  assert.ok(waUrl.startsWith('https://wa.me/?text='));
  assert.ok(decodeURIComponent(waUrl).includes(shareUrl));
  assert.ok(decodeURIComponent(waUrl).includes('AVANTIKA'));
});

test('splitBase64IntoChunks and base64ChunksToBlob round-trip binary bytes cleanly', async () => {
  const rawBytes = new Uint8Array([72, 101, 108, 108, 111, 32, 87, 111, 114, 108, 100]);
  const b64 = Buffer.from(rawBytes).toString('base64');
  const chunks = splitBase64IntoChunks(b64, 4);
  assert.ok(chunks.length > 1);
  assert.ok(chunks.every((c) => c.length <= 4));

  const blob = base64ChunksToBlob(chunks, 'text/plain');
  assert.ok(blob);
  assert.equal(await blob.text(), 'Hello World');
});

test('clampConfigForCloud clamps oversized fields to Firestore blueprint limits', () => {
  const cfg = createDefaultConfig();
  cfg.partnerOneName = 'A'.repeat(120);
  cfg.loveLetterBody = 'L'.repeat(30000);
  cfg.photos[0].caption = 'C'.repeat(400);

  const clamped = clampConfigForCloud(cfg);
  assert.equal(clamped.partnerOneName.length, 80);
  assert.equal(clamped.loveLetterBody.length, 25000);
  assert.equal(clamped.photoCaptions.length, 10);
  assert.equal(clamped.photoCaptions[0].length, 240);
});

import {
  formatFirebaseAuthError,
  hasLocalCustomizations,
  pickMostRecentSurprise,
} from './cloudShareHelpers';

test('hasLocalCustomizations detects written letters, captions, or local media', () => {
  const clean = createDefaultConfig();
  assert.equal(hasLocalCustomizations(clean, false), false);
  assert.equal(hasLocalCustomizations(clean, true), true);

  const withLetter = createDefaultConfig();
  withLetter.loveLetterBody = 'Hello love';
  assert.equal(hasLocalCustomizations(withLetter, false), true);
});

test('pickMostRecentSurprise chooses newest surprise by updatedAtMillis', () => {
  const newest = pickMostRecentSurprise([
    {
      shareId: 'older_token_1234',
      partnerOneName: 'A',
      partnerTwoName: 'G',
      updatedAtMillis: 1000,
      photoCount: 2,
      hasMusic: false,
      hasLetter: true,
    },
    {
      shareId: 'newer_token_1234',
      partnerOneName: 'A',
      partnerTwoName: 'G',
      updatedAtMillis: 5000,
      photoCount: 5,
      hasMusic: true,
      hasLetter: true,
    },
  ]);
  assert.equal(newest?.shareId, 'newer_token_1234');
  assert.equal(pickMostRecentSurprise([]), null);
});

test('formatFirebaseAuthError explains unauthorized-domain and popup blocks clearly', () => {
  const domainMsg = formatFirebaseAuthError(
    new Error('Firebase: Error (auth/unauthorized-domain).'),
    '4-years-of-us-28qo.netlify.app'
  );
  assert.ok(domainMsg?.includes('4-years-of-us-28qo.netlify.app'));
  assert.equal(
    formatFirebaseAuthError(new Error('auth/popup-closed-by-user'), 'localhost'),
    null
  );
});

