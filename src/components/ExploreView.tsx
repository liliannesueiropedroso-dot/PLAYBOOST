import { Search, SlidersHorizontal } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { AppRoute, GameCategory, GameRecord } from '../types/arcade';
import { filterAndSortGames, resolveDynamicBentoSizes, SortOption } from '../utils/catalog';
import { CategoryShowcase } from './CategoryShowcase';
import { GameCard } from './GameCard';
import { CatalogFilterState, RightFilterDrawer } from './RightFilterDrawer';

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
  const [query, setQuery] = useState(initialQuery);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [filters, setFilters] = useState<CatalogFilterState>({
    category: initialCategory,
    sort: 'trending',
    madeWithNexus: false,
    fpsVerified: false,
    orientation: 'all',
  });

  useEffect(() => {
    setFilters((f) => ({ ...f, category: initialCategory }));
  }, [initialCategory]);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  const published = filterAndSortGames(games, { onlyPublished: true });
  const results = filterAndSortGames(published, {
    category: filters.category,
    query,
    sort: filters.sort,
    madeWithNexus: filters.madeWithNexus,
    fpsVerified: filters.fpsVerified,
    orientation: filters.orientation,
    onlyPublished: true,
  });
  const bentoSizes = resolveDynamicBentoSizes(results);

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
            Explorar Catálogo
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#9AA3B2]">
            Filtra por género, tecnología Nexus Engine, 60 FPS o ordena por partidas reales.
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
              placeholder="Buscar título o estudio..."
              className="pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 text-sm text-[#0F172A] dark:text-[#F5F7FF] focus:outline-none focus:border-[#FF5A36]"
            />
          </div>

          <label htmlFor="explore-sort" className="sr-only">
            Ordenar catálogo
          </label>
          <select
            id="explore-sort"
            value={filters.sort}
            onChange={(e) => setFilters((f) => ({ ...f, sort: e.target.value as SortOption }))}
            className="px-3 py-2 rounded-xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 text-sm text-[#0F172A] dark:text-[#F5F7FF] focus:outline-none focus:border-[#FF5A36]"
          >
            <option value="trending">Tendencia</option>
            <option value="rating">Mejor valorados</option>
            <option value="plays">Más jugados</option>
            <option value="newest">Más recientes</option>
          </select>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 text-xs font-bold text-[#0F172A] dark:text-[#F5F7FF] hover:border-[#FF5A36]"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#FF5A36]" />
            <span>Filtros</span>
          </button>
        </div>
      </div>

      <CategoryShowcase
        games={published}
        activeCategory={filters.category}
        onSelectCategory={(category) => setFilters((f) => ({ ...f, category }))}
      />

      {results.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-12 text-center space-y-3">
          <p className="text-base font-bold text-[#0F172A] dark:text-[#F5F7FF]">
            {published.length === 0
              ? 'Aún no hay juegos publicados en la plataforma'
              : 'Sin resultados para esta combinación'}
          </p>
          <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">
            {published.length === 0
              ? 'Crea tu primer título desde Nexus Studio o sube un archivo ZIP en el Panel Developer.'
              : 'Prueba otra categoría o limpia los filtros activos.'}
          </p>
          {published.length === 0 ? (
            <button
              type="button"
              onClick={() => onNavigate({ page: 'studio' })}
              className="px-4 py-2.5 rounded-xl playboost-cta-gradient text-white text-xs font-bold"
            >
              Ir a Nexus Studio
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setFilters({
                  category: 'Todos',
                  sort: 'trending',
                  madeWithNexus: false,
                  fpsVerified: false,
                  orientation: 'all',
                });
                setQuery('');
              }}
              className="px-4 py-2.5 rounded-xl playboost-cta-gradient text-white text-xs font-bold"
            >
              Restablecer catálogo
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 grid-flow-dense auto-rows-[168px] sm:auto-rows-[188px] gap-4">
          {results.map((game) => (
            <GameCard
              key={game.id}
              game={game}
              allowBento
              effectiveBentoSize={bentoSizes[game.id]}
              onPlay={(id) => onNavigate({ page: 'game', gameId: id })}
              onOpenDeveloper={(devId) => onNavigate({ page: 'developer', developerId: devId })}
            />
          ))}
        </div>
      )}

      <RightFilterDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        games={published}
        filters={filters}
        onChange={setFilters}
        onReset={() =>
          setFilters({
            category: 'Todos',
            sort: 'trending',
            madeWithNexus: false,
            fpsVerified: false,
            orientation: 'all',
          })
        }
      />
    </div>
  );
}
