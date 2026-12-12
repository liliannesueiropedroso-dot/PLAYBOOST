import { BentoSize, GameCategory, GameOrientation, GameRecord } from '../types/arcade';

export type SortOption = 'trending' | 'rating' | 'plays' | 'newest';

export function getAverageRating(ratingSum: number, ratingCount: number): number {
  if (ratingCount <= 0) return 0;
  return Math.round((ratingSum / ratingCount) * 10) / 10;
}

export function computePopularityScore(game: GameRecord): number {
  const avg = getAverageRating(game.ratingSum, game.ratingCount);
  const ratingBoost = avg * Math.max(1, game.ratingCount) * 6;
  return game.playsCount + game.likesCount * 8 + game.commentsCount * 10 + ratingBoost;
}

export function resolveDynamicBentoSizes(games: GameRecord[]): Record<string, BentoSize> {
  const result: Record<string, BentoSize> = {};
  if (games.length === 0) return result;

  for (const g of games) {
    result[g.id] = g.bentoSize && g.bentoSize !== '1x1' ? g.bentoSize : '1x1';
  }
  if (games.length < 2) return result;

  const ranked = [...games]
    .map((g) => ({ game: g, score: computePopularityScore(g) }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.game.createdAtMs - a.game.createdAtMs ||
        a.game.id.localeCompare(b.game.id),
    );

  const maxScore = ranked[0].score;
  if (maxScore <= 0) return result;

  ranked.forEach((entry, idx) => {
    const explicit = entry.game.bentoSize;
    if (explicit && explicit !== '1x1') {
      result[entry.game.id] = explicit;
      return;
    }
    if (entry.score <= 0) {
      result[entry.game.id] = '1x1';
      return;
    }
    if (idx === 0) {
      result[entry.game.id] = '2x2';
    } else if (idx === 1 && games.length >= 3) {
      result[entry.game.id] = '1x2';
    } else if (idx === 2 && games.length >= 6 && entry.score >= maxScore * 0.25) {
      result[entry.game.id] = '1x2';
    } else if (idx === 3 && games.length >= 8 && entry.score >= maxScore * 0.35) {
      result[entry.game.id] = '2x2';
    } else {
      result[entry.game.id] = '1x1';
    }
  });

  return result;
}

export function formatCompactNumber(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return String(Math.round(value));
}

export function slugifyTitle(title: string): string {
  const base = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return base.length >= 2 ? base : 'nexus-game';
}

export function filterAndSortGames(
  games: GameRecord[],
  options: {
    category?: GameCategory | 'Todos';
    query?: string;
    sort?: SortOption;
    onlyPublished?: boolean;
    madeWithNexus?: boolean;
    fpsVerified?: boolean;
    orientation?: GameOrientation | 'all';
  },
): GameRecord[] {
  const {
    category = 'Todos',
    query = '',
    sort = 'trending',
    onlyPublished = true,
    madeWithNexus = false,
    fpsVerified = false,
    orientation = 'all',
  } = options;
  const q = query.trim().toLowerCase();

  const filtered = games.filter((game) => {
    if (onlyPublished && game.status !== 'published') return false;
    if (category !== 'Todos' && game.category !== category) return false;
    if (madeWithNexus && !game.madeWithNexus) return false;
    if (fpsVerified && !(game.fpsVerified ?? game.avgFps >= 58)) return false;
    if (orientation !== 'all' && game.orientation && game.orientation !== orientation && game.orientation !== 'any') {
      return false;
    }
    if (q) {
      const hay = `${game.title} ${game.description} ${game.developerName} ${game.tags.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (sort === 'rating') {
      const ra = getAverageRating(a.ratingSum, a.ratingCount);
      const rb = getAverageRating(b.ratingSum, b.ratingCount);
      return rb - ra || b.ratingCount - a.ratingCount;
    }
    if (sort === 'plays') {
      return b.playsCount - a.playsCount;
    }
    if (sort === 'newest') {
      return b.createdAtMs - a.createdAtMs;
    }
    // trending score: weighted plays + likes + recent activity
    const scoreA = a.playsCount * 0.05 + a.likesCount * 2 + a.commentsCount * 3;
    const scoreB = b.playsCount * 0.05 + b.likesCount * 2 + b.commentsCount * 3;
    return scoreB - scoreA;
  });
}
