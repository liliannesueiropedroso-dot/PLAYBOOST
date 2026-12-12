import {
  ArrowRight,
  Code2,
  Flame,
  MessageSquare,
  Play,
  SlidersHorizontal,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import React, { useState } from 'react';
import { AppRoute, GAME_CATEGORIES, GameRecord } from '../types/arcade';
import {
  filterAndSortGames,
  formatCompactNumber,
  getAverageRating,
  resolveDynamicBentoSizes,
} from '../utils/catalog';
import { CategoryShowcase } from './CategoryShowcase';
import { GameCard } from './GameCard';
import { CatalogFilterState, RightFilterDrawer } from './RightFilterDrawer';

interface HomeViewProps {
  games: GameRecord[];
  loading: boolean;
  onNavigate: (route: AppRoute) => void;
}

const DEFAULT_FILTERS: CatalogFilterState = {
  category: 'Todos',
  sort: 'trending',
  madeWithNexus: false,
  fpsVerified: false,
  orientation: 'all',
};

export function HomeView({ games, loading, onNavigate }: HomeViewProps) {
  const [filters, setFilters] = useState<CatalogFilterState>(DEFAULT_FILTERS);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const published = filterAndSortGames(games, { onlyPublished: true });
  const featured =
    published.find((g) => g.bentoSize === '2x2' || g.bentoSize === '3x2') || published[0];

  const filtered = filterAndSortGames(games, {
    category: filters.category,
    sort: filters.sort,
    madeWithNexus: filters.madeWithNexus,
    fpsVerified: filters.fpsVerified,
    orientation: filters.orientation,
    onlyPublished: true,
  });
  const bentoSizes = resolveDynamicBentoSizes(filtered);

  const trendingGames = filterAndSortGames(games, { sort: 'trending' }).slice(0, 3);
  const newestGames = filterAndSortGames(games, { sort: 'newest' }).slice(0, 3);
  const topRatedGames = filterAndSortGames(games, { sort: 'rating' }).slice(0, 3);
  const recentlyCommented = [...published]
    .sort((a, b) => b.commentsCount - a.commentsCount || b.updatedAtMs - a.updatedAtMs)
    .slice(0, 3);

  const activeFiltersCount =
    (filters.category !== 'Todos' ? 1 : 0) +
    (filters.madeWithNexus ? 1 : 0) +
    (filters.fpsVerified ? 1 : 0) +
    (filters.orientation !== 'all' ? 1 : 0) +
    (filters.sort !== 'trending' ? 1 : 0);

  return (
    <div className="space-y-10">
      {/* Hero Spotlight: Featured Published Game OR Studio Launchpad when catalog is empty */}
      {loading ? (
        <div className="h-80 rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 nexus-shimmer" />
      ) : featured ? (
        <section className="relative overflow-hidden rounded-3xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 shadow-sm playboost-grid-bg">
          <div className="grid lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#FF5A36]/10 text-[#FF5A36] text-xs font-bold w-fit">
                  <Flame className="w-3.5 h-3.5" />
                  <span>
                    Destacado · {featured.category} · {featured.developerName}
                  </span>
                </div>
                <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0F172A] dark:text-[#F5F7FF] text-balance leading-[1.06]">
                  {featured.title}
                </h1>
                <p className="text-sm sm:text-base text-slate-600 dark:text-[#9AA3B2] max-w-xl leading-relaxed">
                  {featured.shortDescription || featured.description}
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600 dark:text-[#9AA3B2] font-mono-tabular">
                  <span className="font-semibold text-[#0F172A] dark:text-white">
                    {formatCompactNumber(featured.playsCount)} partidas
                  </span>
                  <span>
                    {getAverageRating(featured.ratingSum, featured.ratingCount).toFixed(1)} / 5 estrellas
                  </span>
                  <span>{featured.avgFps} FPS</span>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'game', gameId: featured.id })}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl playboost-cta-gradient text-white text-sm font-bold shadow-md shadow-[#FF5A36]/25 whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Jugar ahora</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'explore', category: 'Todos' })}
                    className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#F6F8FC] dark:bg-white/5 border border-[#E6ECF5] dark:border-white/15 text-sm font-bold text-[#0F172A] dark:text-[#F5F7FF] hover:border-[#FF5A36] transition-colors whitespace-nowrap"
                  >
                    <span>Explorar catálogo</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 relative min-h-[240px] lg:min-h-[360px] bg-[#0F172A]">
              <img
                src={featured.thumbnailUrl}
                alt={featured.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-black/45 via-transparent to-transparent" />
            </div>
          </div>
        </section>
      ) : (
        <section className="relative overflow-hidden rounded-3xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-6 sm:p-10 shadow-xs playboost-grid-bg">
          <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#FF5A36]/12 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-[#00C2FF]/12 blur-3xl pointer-events-none" />
          <div className="relative max-w-2xl space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#FF5A36]/10 text-[#FF5A36] text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>PLAYBOOST · CATÁLOGO HTML5 Y WEBGL EN VIVO</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0F172A] dark:text-[#F5F7FF] text-balance leading-[1.08]">
              Crea en Nexus Engine y juega tus títulos HTML5 al instante
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-[#9AA3B2] leading-relaxed">
              Todos los juegos de esta plataforma provienen de publicaciones reales verificadas. Abre Nexus Studio 1.2 para construir en 2D/3D o sube tu propio paquete ZIP HTML5 desde el Panel Developer.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate({ page: 'studio' })}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl playboost-cta-gradient text-white text-sm font-bold shadow-md shadow-[#FF5A36]/25 whitespace-nowrap"
              >
                <Code2 className="w-4 h-4" />
                <span>Abrir Nexus Studio</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'dev-console' })}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#F6F8FC] dark:bg-white/5 border border-[#E6ECF5] dark:border-white/15 text-sm font-bold text-[#0F172A] dark:text-[#F5F7FF] hover:border-[#00C2FF] transition-colors whitespace-nowrap"
              >
                <UploadCloud className="w-4 h-4 text-[#00C2FF]" />
                <span>Subir ZIP HTML5</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Quick Category Filter Strip + Right Filter Drawer Trigger */}
      <section aria-label="Filtros rápidos de catálogo" className="w-full min-w-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="w-full min-w-0 sm:flex-1 flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setFilters((f) => ({ ...f, category: 'Todos' }))}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border whitespace-nowrap transition-colors ${
              filters.category === 'Todos'
                ? 'playboost-cta-gradient text-white border-transparent'
                : 'bg-white dark:bg-[#12121C] border-[#E6ECF5] dark:border-white/10 text-slate-700 dark:text-[#9AA3B2] hover:border-[#FF5A36]'
            }`}
          >
            Todos ({published.length})
          </button>
          {GAME_CATEGORIES.map((cat) => {
            const active = filters.category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setFilters((f) => ({ ...f, category: active ? 'Todos' : cat }))}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border whitespace-nowrap transition-colors ${
                  active
                    ? 'playboost-cta-gradient text-white border-transparent'
                    : 'bg-white dark:bg-[#12121C] border-[#E6ECF5] dark:border-white/10 text-slate-700 dark:text-[#9AA3B2] hover:border-[#FF5A36]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 text-xs font-bold text-[#0F172A] dark:text-[#F5F7FF] hover:border-[#FF5A36] transition-colors whitespace-nowrap shrink-0"
        >
          <SlidersHorizontal className="w-4 h-4 text-[#FF5A36]" />
          <span>Filtros avanzados</span>
          {activeFiltersCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-md bg-[#FF5A36] text-white text-[10px] font-mono-tabular">
              {activeFiltersCount}
            </span>
          )}
        </button>
      </section>

      {/* Visual Category Showcase */}
      <CategoryShowcase
        games={published}
        activeCategory={filters.category}
        onSelectCategory={(category) => setFilters((f) => ({ ...f, category }))}
      />

      {/* Dynamic Bento Grid Catalog */}
      <section aria-labelledby="cat-heading" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 id="cat-heading" className="text-xl sm:text-2xl font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
              {filters.category === 'Todos' ? 'Catálogo Bento Instantáneo' : `Juegos de ${filters.category}`}
            </h2>
            <p className="text-xs text-slate-600 dark:text-[#9AA3B2]">
              Pasa el cursor sobre cualquier tarjeta con tráiler para previsualizar el gameplay en movimiento.
            </p>
          </div>
          <span className="text-xs font-mono-tabular font-semibold text-slate-500 dark:text-[#9AA3B2]">
            {filtered.length} {filtered.length === 1 ? 'título publicado' : 'títulos publicados'}
          </span>
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-64 rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 nexus-shimmer"
              />
            ))}
          </div>
        ) : published.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-10 text-center space-y-4">
            <p className="text-base font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
              El catálogo espera su primer lanzamiento real
            </p>
            <p className="text-xs text-slate-500 dark:text-[#9AA3B2] max-w-md mx-auto">
              Sin juegos de relleno ni métricas inventadas: diseña en Nexus Engine 1.2 o sube un archivo .zip real desde tu equipo.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate({ page: 'studio' })}
                className="px-4 py-2.5 rounded-xl playboost-cta-gradient text-white text-xs font-bold"
              >
                Abrir Nexus Studio
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'dev-console' })}
                className="px-4 py-2.5 rounded-xl border border-[#E6ECF5] dark:border-white/15 text-xs font-bold text-[#0F172A] dark:text-[#F5F7FF]"
              >
                Panel Developer
              </button>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-10 text-center space-y-3">
            <p className="text-sm font-bold text-[#0F172A] dark:text-[#F5F7FF]">
              Ningún juego coincide con los filtros seleccionados.
            </p>
            <button
              type="button"
              onClick={() => setFilters(DEFAULT_FILTERS)}
              className="px-4 py-2 rounded-xl playboost-cta-gradient text-white text-xs font-bold"
            >
              Limpiar filtros
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 grid-flow-dense auto-rows-[168px] sm:auto-rows-[188px] gap-4">
            {filtered.map((game) => (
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
      </section>

      {/* Curated Discovery Lanes */}
      {!loading && published.length > 0 && (
        <div className="grid lg:grid-cols-3 gap-6">
          <DiscoveryColumn
            title="Trending"
            subtitle="Mayor actividad real"
            games={trendingGames}
            onPlay={(id) => onNavigate({ page: 'game', gameId: id })}
          />
          <DiscoveryColumn
            title="Nuevos lanzamientos"
            subtitle="Estrenos recientes"
            games={newestGames}
            onPlay={(id) => onNavigate({ page: 'game', gameId: id })}
          />
          <DiscoveryColumn
            title="Top valorados"
            subtitle="Elegidos por jugadores"
            games={topRatedGames}
            onPlay={(id) => onNavigate({ page: 'game', gameId: id })}
          />
        </div>
      )}

      {/* Recently Commented Strip */}
      {!loading && recentlyCommented.some((g) => g.commentsCount > 0) && (
        <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#00C2FF]" />
              <h2 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
                Recién comentados
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'explore', category: 'Todos' })}
              className="text-xs font-bold text-[#FF5A36] hover:underline whitespace-nowrap"
            >
              Ver todo
            </button>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            {recentlyCommented
              .filter((g) => g.commentsCount > 0)
              .map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onNavigate({ page: 'game', gameId: g.id })}
                  className="flex items-center gap-3 p-3 rounded-xl border border-[#E6ECF5] dark:border-white/10 hover:border-[#FF5A36]/60 text-left transition-colors"
                >
                  <img
                    src={g.thumbnailUrl}
                    alt={g.title}
                    referrerPolicy="no-referrer"
                    className="w-16 h-10 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0F172A] dark:text-[#F5F7FF] truncate">
                      {g.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-[#9AA3B2] font-mono-tabular">
                      {g.commentsCount} comentarios · {g.category}
                    </p>
                  </div>
                </button>
              ))}
          </div>
        </section>
      )}

      <RightFilterDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        games={published}
        filters={filters}
        onChange={setFilters}
        onReset={() => setFilters(DEFAULT_FILTERS)}
      />
    </div>
  );
}

function DiscoveryColumn({
  title,
  subtitle,
  games,
  onPlay,
}: {
  title: string;
  subtitle: string;
  games: GameRecord[];
  onPlay: (id: string) => void;
}) {
  return (
    <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-5 space-y-4">
      <div>
        <h3 className="text-base font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">{title}</h3>
        <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">{subtitle}</p>
      </div>
      <div className="divide-y divide-[#E6ECF5] dark:divide-white/5">
        {games.map((g, idx) => (
          <button
            key={g.id}
            type="button"
            onClick={() => onPlay(g.id)}
            className="w-full py-3 flex items-center justify-between gap-3 text-left hover:opacity-85 transition-opacity"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-xs font-mono-tabular font-bold text-slate-400 dark:text-[#9AA3B2] w-4">
                {idx + 1}.
              </span>
              <img
                src={g.thumbnailUrl}
                alt={g.title}
                referrerPolicy="no-referrer"
                className="w-14 h-8 rounded-lg object-cover shrink-0"
              />
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#0F172A] dark:text-[#F5F7FF] truncate">
                  {g.title}
                </p>
                <p className="text-xs text-slate-500 dark:text-[#9AA3B2] truncate">
                  {g.category} · {formatCompactNumber(g.playsCount)} plays
                </p>
              </div>
            </div>
            <span className="text-xs font-mono-tabular font-bold text-[#10B981] shrink-0">
              {getAverageRating(g.ratingSum, g.ratingCount).toFixed(1)}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
