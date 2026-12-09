import { Search } from 'lucide-react';
import React, { useState } from 'react';
import { AppRoute, GameCategory, GameRecord } from '../types/arcade';
import { filterAndSortGames, SortOption } from '../utils/catalog';
import { CategoryShowcase } from './CategoryShowcase';
import { GameCard } from './GameCard';

interface ExploreViewProps {
  games: GameRecord[];
  initialCategory?: GameCategory | 'Todos';
  initialQuery?: string;
  onNavigate: (route: AppRoute) => void;
}

export function ExploreView({
  games,
  initialCategory = 'Todos',
  initialQuery = '',
  onNavigate,
}: ExploreViewProps) {
  const [category, setCategory] = useState<GameCategory | 'Todos'>(initialCategory);
  const [query, setQuery] = useState(initialQuery);
  const [sort, setSort] = useState<SortOption>('trending');

  const published = filterAndSortGames(games, { onlyPublished: true });
  const results = filterAndSortGames(published, {
    category,
    query,
    sort,
    onlyPublished: true,
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-[#F5F7FF]">
            Explorar y Ranking
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#9AA3B2]">
            Filtra por género, busca por estudio o ordena por valoración y partidas reales.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 dark:text-[#9AA3B2] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="explore-search" className="sr-only">
              Filtrar juegos
            </label>
            <input
              id="explore-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar título..."
              className="pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-[#F5F7FF] focus:outline-none focus:border-[#7C5CFF]"
            />
          </div>

          <label htmlFor="explore-sort" className="sr-only">
            Ordenar catálogo
          </label>
          <select
            id="explore-sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortOption)}
            className="px-3 py-2 rounded-xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-[#F5F7FF] focus:outline-none focus:border-[#7C5CFF]"
          >
            <option value="trending">Tendencia</option>
            <option value="rating">Mejor valorados</option>
            <option value="plays">Más jugados</option>
            <option value="newest">Más recientes</option>
          </select>
        </div>
      </div>

      <CategoryShowcase
        games={published}
        activeCategory={category}
        onSelectCategory={setCategory}
      />

      {results.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 p-12 text-center space-y-3">
          <p className="text-base font-semibold text-slate-900 dark:text-[#F5F7FF]">
            {published.length === 0
              ? 'Aún no hay juegos publicados en la plataforma'
              : 'Sin resultados para esta combinación'}
          </p>
          <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">
            {published.length === 0
              ? 'Crea tu primer título desde Nexus Studio o el Panel Developer.'
              : 'Prueba otra categoría o limpia el término de búsqueda.'}
          </p>
          {published.length === 0 ? (
            <button
              type="button"
              onClick={() => onNavigate({ page: 'studio' })}
              className="px-4 py-2 rounded-lg bg-[#7C5CFF] text-white text-xs font-semibold"
            >
              Ir a Nexus Studio
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setCategory('Todos');
                setQuery('');
              }}
              className="px-4 py-2 rounded-lg bg-[#7C5CFF] text-white text-xs font-semibold"
            >
              Restablecer catálogo
            </button>
          )}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {results.map((game) => (
            <GameCard
              key={game.id}
              game={game}
              onPlay={(id) => onNavigate({ page: 'game', gameId: id })}
              onOpenDeveloper={(devId) => onNavigate({ page: 'developer', developerId: devId })}
            />
          ))}
        </div>
      )}
    </div>
  );
}
