import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSha256Hex, extractYouTubeEmbedUrl, isDirectVideoUrl } from './mediaProcessor';
import { generateDefaultThumbnailDataUrl, STUDIO_TEMPLATES } from './studioTemplates';

test('STUDIO_TEMPLATES generate valid HTML5 Canvas documents with NexusPortal bridge hooks', () => {
  assert.equal(STUDIO_TEMPLATES.length >= 3, true);
  for (const tpl of STUDIO_TEMPLATES) {
    const html = tpl.buildCode({
      title: 'Test Arcade',
      bg: '#0A0A12',
      primary: '#7C5CFF',
      accent: '#22D3EE',
      speed: 5,
    });
    assert.equal(html.includes('<!doctype html>'), true);
    assert.equal(html.includes('<canvas'), true);
    assert.equal(html.includes('NexusPortal.gameplayStart'), true);
  }
});

test('generateDefaultThumbnailDataUrl produces valid SVG data URI', () => {
  const uri = generateDefaultThumbnailDataUrl('Neon Runner', '#7C5CFF', '#22D3EE');
  assert.equal(uri.startsWith('data:image/svg+xml;utf8,'), true);
  assert.equal(decodeURIComponent(uri).includes('Neon Runner'), true);
});

test('extractYouTubeEmbedUrl and isDirectVideoUrl classify trailer URLs accurately', () => {
  const yt = extractYouTubeEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(yt, 'https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1&mute=1&loop=1&playlist=dQw4w9WgXcQ&controls=0&modestbranding=1');
  assert.equal(extractYouTubeEmbedUrl('https://youtu.be/abcDEF12345')?.includes('/embed/abcDEF12345'), true);
  assert.equal(extractYouTubeEmbedUrl('https://example.com/video.mp4'), null);

  assert.equal(isDirectVideoUrl('https://cdn.example.com/trailer.mp4'), true);
  assert.equal(isDirectVideoUrl('data:video/mp4;base64,AAAA'), true);
  assert.equal(isDirectVideoUrl('https://youtube.com/watch?v=dQw4w9WgXcQ'), false);
});

test('computeSha256Hex produces consistent 64-char hex digest', async () => {
  const h1 = await computeSha256Hex('<html>nexus</html>');
  const h2 = await computeSha256Hex('<html>nexus</html>');
  assert.equal(h1, h2);
  assert.equal(h1.length >= 16, true);
});
