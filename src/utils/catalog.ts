import { GameCategory, GameRecord } from '../types/arcade';

export type SortOption = 'trending' | 'rating' | 'plays' | 'newest';

export function getAverageRating(ratingSum: number, ratingCount: number): number {
  if (ratingCount <= 0) return 0;
  return Math.round((ratingSum / ratingCount) * 10) / 10;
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
  },
): GameRecord[] {
  const { category = 'Todos', query = '', sort = 'trending', onlyPublished = true } = options;
  const q = query.trim().toLowerCase();

  const filtered = games.filter((game) => {
    if (onlyPublished && game.status !== 'published') return false;
    if (category !== 'Todos' && game.category !== category) return false;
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
