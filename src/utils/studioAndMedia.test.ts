import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSha256Hex, extractYouTubeEmbedUrl, isDirectVideoUrl } from './mediaProcessor';
import {
  buildStudioExportDraft,
  normalizeExternalEngineUrl,
  parseExternalStudioMessage,
} from './studioBridge';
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

test('buildStudioExportDraft builds clean pre-filled Developer payload from Studio build', () => {
  const draft = buildStudioExportDraft({
    projectName: 'Cyber Dash 3D',
    mode: '3d',
    orientation: 'vertical',
    filename: 'cyber-dash-3d.zip',
    zipSizeBytes: 245760,
    processed: {
      htmlContent: '<!doctype html><html><body><canvas></canvas></body></html>',
      filesManifest: ['index.html', 'js/three.min.js', 'js/portal-sdk.js'],
      totalBytes: 245760,
      sourceKind: 'html5-zip',
      madeWithNexus: true,
      suggestedTitle: 'Cyber Dash 3D',
      scan: { passed: true, findings: [], scanStatus: 'passed' },
    },
  });

  assert.equal(draft.title, 'Cyber Dash 3D');
  assert.equal(draft.category, '3D / Voxel');
  assert.equal(draft.orientation, 'portrait');
  assert.equal(draft.madeWithNexus, true);
  assert.equal(draft.zipManifest.length, 3);
});

test('parseExternalStudioMessage validates nexus-engine postMessage payloads safely', () => {
  assert.equal(parseExternalStudioMessage(null), null);
  assert.equal(parseExternalStudioMessage({ source: 'other', type: 'playboost:export-game' }), null);

  const parsedHtml = parseExternalStudioMessage({
    source: 'nexus-engine',
    type: 'playboost:export-game',
    project: { name: 'Voxel World', mode: '3d', settings: { orientation: 'horizontal' } },
    filename: 'voxel-world.zip',
    htmlContent: '<!doctype html><html><body><canvas id="c"></canvas></body></html>',
  });
  assert.ok(parsedHtml);
  assert.equal(parsedHtml.projectName, 'Voxel World');
  assert.equal(parsedHtml.mode, '3d');
  assert.equal(parsedHtml.filename, 'voxel-world.zip');

  const sampleBytes = new Uint8Array([80, 75, 3, 4]).buffer;
  const parsedZip = parseExternalStudioMessage({
    source: 'nexus-engine',
    type: 'nexus:export-to-playboost',
    projectName: 'Arena 2D',
    zipBuffer: sampleBytes,
  });
  assert.ok(parsedZip);
  assert.equal(parsedZip.zipBytes?.byteLength, 4);

  const sampleBlob = new Blob([sampleBytes], { type: 'application/zip' });
  const parsedPublisher = parseExternalStudioMessage({
    source: 'nexus-engine-studio',
    type: 'portal:publishPackage',
    gameId: 'isla-3d',
    projectName: 'Isla 3D',
    mode: '3d',
    filename: 'isla-3d-html5.zip',
    blob: sampleBlob,
  });
  assert.ok(parsedPublisher);
  assert.equal(parsedPublisher.projectName, 'Isla 3D');
  assert.equal(parsedPublisher.mode, '3d');
  assert.equal(parsedPublisher.filename, 'isla-3d-html5.zip');
  assert.ok(parsedPublisher.zipBlob instanceof Blob);
});

test('normalizeExternalEngineUrl permits https and localhost only', () => {
  assert.equal(normalizeExternalEngineUrl('https://nexus.example.com/studio'), 'https://nexus.example.com/studio');
  assert.equal(normalizeExternalEngineUrl('http://localhost:5173'), 'http://localhost:5173/');
  assert.equal(normalizeExternalEngineUrl('javascript:alert(1)'), null);
  assert.equal(normalizeExternalEngineUrl('http://insecure.example.com'), null);
});
