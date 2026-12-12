import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePopularityScore,
  filterAndSortGames,
  formatCompactNumber,
  getAverageRating,
  resolveDynamicBentoSizes,
  slugifyTitle,
} from './catalog';
import { GameRecord } from '../types/arcade';

const sampleGames: GameRecord[] = [
  {
    id: 'g1',
    slug: 'orbital-drift',
    title: 'Orbital Drift',
    description: 'Carreras antigravedad en circuitos orbitales.',
    category: 'Carreras',
    tags: ['drift', 'sci-fi'],
    thumbnailUrl: '/x.jpg',
    runtimeKey: 'orbital-drift',
    developerId: 'dev1',
    developerName: 'NovaForge',
    status: 'published',
    badge: 'Trending',
    version: '1.0.0',
    scanStatus: 'passed',
    playsCount: 14200,
    likesCount: 980,
    ratingSum: 480,
    ratingCount: 100,
    commentsCount: 45,
    avgFps: 60,
    avgLoadMs: 420,
    avgDurationSec: 210,
    createdAtMs: 1000,
    updatedAtMs: 2000,
  },
  {
    id: 'g2',
    slug: 'pulse-matrix',
    title: 'Pulse Matrix',
    description: 'Rompecabezas de prismas y haces de luz.',
    category: 'Puzzle',
    tags: ['logica'],
    thumbnailUrl: '/y.jpg',
    runtimeKey: 'pulse-matrix',
    developerId: 'dev2',
    developerName: 'KuroLogic',
    status: 'published',
    badge: 'Top',
    version: '1.2.0',
    scanStatus: 'passed',
    playsCount: 8500,
    likesCount: 640,
    ratingSum: 495,
    ratingCount: 100,
    commentsCount: 22,
    avgFps: 60,
    avgLoadMs: 310,
    avgDurationSec: 340,
    createdAtMs: 3000,
    updatedAtMs: 3500,
  },
  {
    id: 'g3',
    slug: 'draft-hidden',
    title: 'Draft Game',
    description: 'Pendiente de revisión.',
    category: 'Arcade',
    tags: [],
    thumbnailUrl: '/z.jpg',
    runtimeKey: 'chrono-breaker',
    developerId: 'dev1',
    developerName: 'NovaForge',
    status: 'pending_review',
    badge: 'Nuevo',
    version: '0.1.0',
    scanStatus: 'passed',
    playsCount: 0,
    likesCount: 0,
    ratingSum: 0,
    ratingCount: 0,
    commentsCount: 0,
    avgFps: 60,
    avgLoadMs: 300,
    avgDurationSec: 0,
    createdAtMs: 5000,
    updatedAtMs: 5000,
  },
];

test('getAverageRating and formatCompactNumber format accurately', () => {
  assert.equal(getAverageRating(0, 0), 0);
  assert.equal(getAverageRating(485, 100), 4.9);
  assert.equal(formatCompactNumber(950), '950');
  assert.equal(formatCompactNumber(14200), '14.2k');
  assert.equal(formatCompactNumber(2000000), '2M');
});

test('slugifyTitle normalizes Spanish accents and punctuation', () => {
  assert.equal(slugifyTitle('Acción Rápida 3000!'), 'accion-rapida-3000');
});

test('filterAndSortGames excludes pending by default and filters by category/query', () => {
  const published = filterAndSortGames(sampleGames, {});
  assert.equal(published.length, 2);
  assert.equal(published[0].id, 'g1');

  const puzzles = filterAndSortGames(sampleGames, { category: 'Puzzle' });
  assert.equal(puzzles.length, 1);
  assert.equal(puzzles[0].id, 'g2');

  const topRated = filterAndSortGames(sampleGames, { sort: 'rating' });
  assert.equal(topRated[0].id, 'g2');
});

test('resolveDynamicBentoSizes assigns larger Bento tiles based on real popularity stats', () => {
  const third: GameRecord = {
    ...sampleGames[1],
    id: 'g4',
    slug: 'mini-puzzle',
    title: 'Mini Puzzle',
    playsCount: 10,
    likesCount: 0,
    ratingSum: 0,
    ratingCount: 0,
    commentsCount: 0,
  };
  assert.ok(computePopularityScore(sampleGames[0]) > computePopularityScore(sampleGames[1]));
  const sizes = resolveDynamicBentoSizes([sampleGames[0], sampleGames[1], third]);
  assert.equal(sizes['g1'], '2x2');
  assert.equal(sizes['g2'], '1x2');
  assert.equal(sizes['g4'], '1x1');
});
