import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GALLERY_SLOT_COUNT,
  countUploadedPhotos,
  createDefaultConfig,
  getNextPage,
  getPreviousPage,
  isValidAudioFile,
  isValidImageFile,
  normalizeAnniversaryConfig,
  normalizePhotoSlots,
  parseInitialPageFromSearch,
  splitPreservedParagraphs,
} from './anniversaryState';

test('default config initializes AVANTIKA & GUNJAN with 10 empty photo slots and no auto-generated letters', () => {
  const cfg = createDefaultConfig();
  assert.equal(cfg.partnerOneName, 'AVANTIKA');
  assert.equal(cfg.partnerTwoName, 'GUNJAN');
  assert.equal(cfg.welcomeSubtitle, 'Four Years, Countless Memories, One Forever.');
  assert.equal(cfg.loveLetterBody, '');
  assert.equal(cfg.finalMessage, '');
  assert.equal(cfg.photos.length, GALLERY_SLOT_COUNT);
  assert.equal(countUploadedPhotos(cfg.photos), 0);
});

test('normalizePhotoSlots always guarantees exactly 10 slots', () => {
  const shortSlots = normalizePhotoSlots([{ index: 0, caption: 'First date', hasMedia: true }]);
  assert.equal(shortSlots.length, 10);
  assert.equal(shortSlots[0].caption, 'First date');
  assert.equal(shortSlots[0].hasMedia, true);
  assert.equal(shortSlots[9].index, 9);
  assert.equal(shortSlots[9].hasMedia, false);

  const longSlots = normalizePhotoSlots(
    Array.from({ length: 15 }, (_, i) => ({ index: i, caption: `Photo ${i}` }))
  );
  assert.equal(longSlots.length, 10);
  assert.equal(longSlots[9].caption, 'Photo 9');
});

test('normalizeAnniversaryConfig preserves custom text while falling back safely on blanks', () => {
  const normalized = normalizeAnniversaryConfig({
    partnerOneName: '  ',
    partnerTwoName: 'Gunjan ❤️',
    loveLetterBody: 'Paragraph 1\nLine 2\n\nParagraph 2',
    hasMusic: true,
    musicTitle: 'our-song.mp3',
  });
  assert.equal(normalized.partnerOneName, 'AVANTIKA');
  assert.equal(normalized.partnerTwoName, 'Gunjan ❤️');
  assert.equal(normalized.loveLetterBody, 'Paragraph 1\nLine 2\n\nParagraph 2');
  assert.equal(normalized.hasMusic, true);
  assert.equal(normalized.musicTitle, 'our-song.mp3');
});

test('splitPreservedParagraphs keeps single line breaks inside paragraphs and separates blank lines', () => {
  assert.deepEqual(splitPreservedParagraphs(''), []);
  assert.deepEqual(splitPreservedParagraphs('   \n\n  '), []);
  const paragraphs = splitPreservedParagraphs('Line A\nLine B\r\n\r\nSecond paragraph');
  assert.deepEqual(paragraphs, ['Line A\nLine B', 'Second paragraph']);
});

test('page navigation helpers step sequentially 1 -> 2 -> 3 -> 4 -> 1', () => {
  assert.equal(getNextPage(1), 2);
  assert.equal(getNextPage(2), 3);
  assert.equal(getNextPage(3), 4);
  assert.equal(getNextPage(4), 1);
  assert.equal(getPreviousPage(4), 3);
  assert.equal(getPreviousPage(1), 1);
});

test('parseInitialPageFromSearch supports ?autostart=1 and ?page=N', () => {
  assert.equal(parseInitialPageFromSearch(''), 1);
  assert.equal(parseInitialPageFromSearch('?autostart=1'), 2);
  assert.equal(parseInitialPageFromSearch('?page=3'), 3);
  assert.equal(parseInitialPageFromSearch('?page=4'), 4);
});

test('file validators accept image and audio files and reject invalid files', () => {
  assert.equal(isValidImageFile({ type: 'image/jpeg', name: 'pic.jpg' }), true);
  assert.equal(isValidImageFile({ type: '', name: 'photo.webp' }), true);
  assert.equal(isValidImageFile({ type: 'text/plain', name: 'notes.txt' }), false);

  assert.equal(isValidAudioFile({ type: 'audio/mpeg', name: 'song.mp3' }), true);
  assert.equal(isValidAudioFile({ type: '', name: 'voice.m4a' }), true);
  assert.equal(isValidAudioFile({ type: 'image/png', name: 'pic.png' }), false);
});
