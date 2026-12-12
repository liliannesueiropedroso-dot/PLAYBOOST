import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkProfanityAndSpam,
  checkRateLimit,
  normalizeModerationText,
  scanGameSource,
  validateGameSubmission,
} from './moderation';

test('normalizeModerationText strips accents and leetspeak', () => {
  assert.equal(normalizeModerationText('Estúp1d0!'), 'estupido');
  assert.equal(normalizeModerationText('M13rd4'), 'mierda');
});

test('checkProfanityAndSpam blocks profanity, spam repetition, and external URLs', () => {
  assert.equal(checkProfanityAndSpam('Gran juego muy fluido!').allowed, true);
  assert.equal(checkProfanityAndSpam('Esto es una m13rd4').allowed, false);
  assert.equal(checkProfanityAndSpam('Visita https://spam-site.xyz').allowed, false);
  assert.equal(checkProfanityAndSpam('aaaaaaaaaaaa').allowed, false);
});

test('checkRateLimit enforces cooldown window', () => {
  assert.equal(checkRateLimit(null, 10000, 5000).allowed, true);
  assert.equal(checkRateLimit(8000, 10000, 5000).allowed, false);
  assert.equal(checkRateLimit(8000, 10000, 5000).waitSeconds, 3);
  assert.equal(checkRateLimit(4000, 10000, 5000).allowed, true);
});

test('scanGameSource catches eval, document.cookie, and external fetch', () => {
  const clean = scanGameSource('window.NexusPortal.init({ gameId: "g1" });');
  assert.equal(clean.passed, true);
  assert.equal(clean.scanStatus, 'passed');

  const risky = scanGameSource('const x = eval("1+1"); console.log(document.cookie);');
  assert.equal(risky.passed, false);
  assert.equal(risky.scanStatus, 'flagged');
  assert.equal(risky.findings.length, 2);
});

test('validateGameSubmission enforces 3-60 title, 20-2000 desc, thumbnail, and category', () => {
  const bad = validateGameSubmission({
    title: 'AB',
    description: 'muy corta',
    category: 'Unknown',
    version: '',
    thumbnailUrl: '',
    sourceCode: '',
  });
  assert.equal(bad.valid, false);
  assert.equal(bad.errors.length, 5);

  const good = validateGameSubmission({
    title: 'Neon Runner',
    description: 'Un arcade vertical construido con Nexus Engine y controles responsivos.',
    category: 'Arcade',
    version: '1.0.0',
    thumbnailUrl: 'data:image/webp;base64,AAAA',
    sourceCode: 'NexusPortal.gameplayStart();',
  });
  assert.equal(good.valid, true);
});

test('validateGameSubmission accepts expanded 18 categories including 3D / Voxel, Plataformas, Disparos, and Terror', () => {
  for (const cat of ['3D / Voxel', 'Plataformas', 'Disparos', 'Terror', 'Tycoon', 'Ritmo', 'Cartas y Mesa', '.io']) {
    const res = validateGameSubmission({
      title: `Juego ${cat}`,
      description: 'Descripción completa de prueba con al menos veinte caracteres válidos.',
      category: cat,
      version: '1.0.0',
      thumbnailUrl: 'data:image/webp;base64,AAAA',
      sourceCode: 'NexusPortal.gameplayStart();',
    });
    assert.equal(res.valid, true, `Category ${cat} should be valid`);
  }
});
