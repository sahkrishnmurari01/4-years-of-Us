import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultConfig } from './anniversaryState';
import {
  dataUrlToBlob,
  formatByteSize,
  mergeBundleAndLocalConfig,
  parseKeepsakeBundle,
} from './keepsakeBundle';

test('parseKeepsakeBundle validates and normalizes bundle config and 10 media slots', () => {
  const cfg = createDefaultConfig();
  cfg.loveLetterBody = 'Bundled love letter\n\nSecond paragraph';
  cfg.finalMessage = 'Bundled final note';

  const parsed = parseKeepsakeBundle({
    version: 1,
    exportedAt: '2026-12-11T00:00:00.000Z',
    config: cfg,
    media: {
      photos: [
        { dataUrl: 'data:image/png;base64,AAAA', fileName: 'pic1.png', mimeType: 'image/png' },
      ],
      finalImage: null,
      music: {
        dataUrl: 'data:audio/mpeg;base64,BBBB',
        fileName: 'our-song.mp3',
        mimeType: 'audio/mpeg',
      },
    },
  });

  assert.ok(parsed);
  assert.equal(parsed.media.photos.length, 10);
  assert.equal(parsed.config.photos[0].hasMedia, true);
  assert.equal(parsed.config.photos[1].hasMedia, false);
  assert.equal(parsed.config.hasMusic, true);
  assert.equal(parsed.config.musicTitle, 'our-song.mp3');
  assert.equal(parsed.config.loveLetterBody, 'Bundled love letter\n\nSecond paragraph');
});

test('mergeBundleAndLocalConfig uses bundled defaults for new visitors and preserves written local letters', () => {
  const bundled = createDefaultConfig();
  bundled.partnerOneName = 'AVANTIKA ❤️';
  bundled.loveLetterBody = 'Default bundled letter';
  bundled.finalMessage = 'Default final note';
  bundled.photos[0].caption = 'Bundled caption 1';
  bundled.photos[0].hasMedia = true;
  bundled.hasMusic = true;
  bundled.musicTitle = 'song.mp3';

  // New visitor with empty local storage gets full bundled defaults
  const freshVisitor = mergeBundleAndLocalConfig(bundled, null);
  assert.equal(freshVisitor.partnerOneName, 'AVANTIKA ❤️');
  assert.equal(freshVisitor.loveLetterBody, 'Default bundled letter');
  assert.equal(freshVisitor.finalMessage, 'Default final note');
  assert.equal(freshVisitor.photos[0].caption, 'Bundled caption 1');
  assert.equal(freshVisitor.hasMusic, true);

  // Returning user with written local letters keeps their written letters intact
  const localEdits = createDefaultConfig();
  localEdits.loveLetterBody = 'My own handwritten letter\nLine 2\n\nPara 2';
  localEdits.finalMessage = ''; // Empty locally -> inherits bundle
  localEdits.photos[1].caption = 'Local caption 2';

  const merged = mergeBundleAndLocalConfig(bundled, localEdits);
  assert.equal(merged.loveLetterBody, 'My own handwritten letter\nLine 2\n\nPara 2');
  assert.equal(merged.finalMessage, 'Default final note');
  assert.equal(merged.photos[0].caption, 'Bundled caption 1');
  assert.equal(merged.photos[1].caption, 'Local caption 2');
});

test('dataUrlToBlob converts base64 data URLs to Blob cleanly', async () => {
  const dataUrl = 'data:text/plain;base64,SGVsbG8=';
  const blob = dataUrlToBlob(dataUrl);
  assert.ok(blob);
  assert.equal(blob.type, 'text/plain');
  assert.equal(await blob.text(), 'Hello');
  assert.equal(dataUrlToBlob('https://example.com/a.png'), null);
});

test('formatByteSize formats bytes, KB, and MB cleanly', () => {
  assert.equal(formatByteSize(512), '512 B');
  assert.equal(formatByteSize(2048), '2.0 KB');
  assert.equal(formatByteSize(3 * 1024 * 1024), '3.0 MB');
});
