import { ArrowRight, Code2, MessageSquare, Moon, Play, Search, Sun, UploadCloud, Volume2, VolumeX } from 'lucide-react';
import React, { useState } from 'react';
import { AppRoute, GameCategory, GameRecord } from '../types/arcade';
import { filterAndSortGames, formatCompactNumber, getAverageRating } from '../utils/catalog';
import { CategoryShowcase } from './CategoryShowcase';
import { GameCard } from './GameCard';

interface HomeViewProps {
  games: GameRecord[];
  loading: boolean;
  darkMode: boolean;
  muted: boolean;
  onToggleTheme: () => void;
  onToggleMute: () => void;
  onNavigate: (route: AppRoute) => void;
}

export function HomeView({
  games,
  loading,
  darkMode,
  muted,
  onToggleTheme,
  onToggleMute,
  onNavigate,
}: HomeViewProps) {
  const [searchInput, setSearchInput] = useState('');
  const [activeCategory, setActiveCategory] = useState<GameCategory | 'Todos'>('Todos');

  const published = filterAndSortGames(games, { onlyPublished: true });
  const featured = published[0];
  const filtered = filterAndSortGames(games, {
    category: activeCategory,
    query: searchInput,
    sort: 'trending',
    onlyPublished: true,
  });

  const trendingGames = filterAndSortGames(games, { sort: 'trending' }).slice(0, 3);
  const newestGames = filterAndSortGames(games, { sort: 'newest' }).slice(0, 3);
  const topRatedGames = filterAndSortGames(games, { sort: 'rating' }).slice(0, 3);
  const recentlyCommented = [...published]
    .sort((a, b) => b.commentsCount - a.commentsCount || b.updatedAtMs - a.updatedAtMs)
    .slice(0, 3);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onNavigate({ page: 'explore', category: activeCategory, query: searchInput });
  };

  return (
    <div className="space-y-12">
      {/* Toolbar: Search + Preferences */}
      <section aria-label="Búsqueda y preferencias" className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-xl">
          <Search className="w-4 h-4 text-slate-400 dark:text-[#9AA3B2] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <label htmlFor="home-search" className="sr-only">
            Buscar juegos o creadores
          </label>
          <input
            id="home-search"
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Buscar juegos o estudios..."
            className="w-full pl-10 pr-20 py-2.5 rounded-xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-[#F5F7FF] placeholder:text-slate-400 dark:placeholder:text-[#9AA3B2] focus:outline-none focus:border-[#7C5CFF]"
          />
          <button
            type="submit"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-lg bg-[#7C5CFF] text-white text-xs font-semibold hover:bg-[#6A48EE] transition-colors"
          >
            Buscar
          </button>
        </form>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Activar efectos de sonido' : 'Silenciar efectos de sonido'}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-[#9AA3B2] hover:text-slate-900 dark:hover:text-[#F5F7FF] transition-colors whitespace-nowrap"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-[#22D3EE]" />}
            <span>{muted ? 'Sonido silenciado' : 'Sonido activo'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={darkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-[#9AA3B2] hover:text-slate-900 dark:hover:text-[#F5F7FF] transition-colors whitespace-nowrap"
          >
            {darkMode ? <Sun className="w-4 h-4 text-[#A3E635]" /> : <Moon className="w-4 h-4 text-[#7C5CFF]" />}
            <span>{darkMode ? 'Claro' : 'Oscuro'}</span>
          </button>
        </div>
      </section>

      {/* Hero Spotlight (100% real data: featured published game OR Studio Launchpad when catalog is empty) */}
      {loading ? (
        <div className="h-80 rounded-2xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 nexus-shimmer" />
      ) : featured ? (
        <section className="relative overflow-hidden rounded-2xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 nexus-grid-bg">
          <div className="grid lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <p className="text-xs font-medium text-[#7C5CFF] dark:text-[#22D3EE]">
                  Destacado · {featured.category} · {featured.developerName}
                </p>
                <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-[#F5F7FF] text-balance leading-[1.08]">
                  {featured.title}
                </h1>
                <p className="text-sm sm:text-base text-slate-600 dark:text-[#9AA3B2] max-w-xl leading-relaxed">
                  {featured.shortDescription || featured.description}
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-[#9AA3B2] font-mono-tabular">
                  <span>{formatCompactNumber(featured.playsCount)} partidas</span>
                  <span>
                    {getAverageRating(featured.ratingSum, featured.ratingCount).toFixed(1)} / 5 valoración
                  </span>
                  <span>{featured.avgFps} FPS estables</span>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'game', gameId: featured.id })}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#7C5CFF] text-white text-sm font-semibold hover:bg-[#6A48EE] transition-colors whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Jugar ahora</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'explore', category: 'Todos' })}
                    className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-slate-300 dark:border-white/15 text-sm font-medium text-slate-800 dark:text-[#F5F7FF] hover:border-[#7C5CFF] transition-colors whitespace-nowrap"
                  >
                    <span>Explorar catálogo</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 relative min-h-[240px] lg:min-h-[360px] bg-slate-900">
              <img
                src={featured.thumbnailUrl}
                alt={featured.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-[#12121C]/70 via-transparent to-transparent" />
            </div>
          </div>
        </section>
      ) : (
        <section className="relative overflow-hidden rounded-2xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 p-6 sm:p-10 nexus-grid-bg">
          <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#7C5CFF]/15 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-[#22D3EE]/10 blur-3xl pointer-events-none" />
          <div className="relative max-w-2xl space-y-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#7C5CFF] dark:text-[#22D3EE]">
              Plataforma de juegos HTML5 · Catálogo en vivo
            </p>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-[#F5F7FF] text-balance leading-[1.08]">
              Crea, publica y juega títulos HTML5 reales desde el navegador
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-[#9AA3B2] leading-relaxed">
              Aún no hay juegos publicados en el catálogo. Abre el motor integrado Nexus Studio para diseñar tu primer juego o sube un paquete HTML5 desde el Panel Developer.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate({ page: 'studio' })}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#7C5CFF] text-white text-sm font-semibold hover:bg-[#6A48EE] transition-colors whitespace-nowrap"
              >
                <Code2 className="w-4 h-4" />
                <span>Abrir Nexus Studio</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'dev-console' })}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-slate-300 dark:border-white/15 text-sm font-medium text-slate-800 dark:text-[#F5F7FF] hover:border-[#22D3EE] transition-colors whitespace-nowrap"
              >
                <UploadCloud className="w-4 h-4 text-[#22D3EE]" />
                <span>Subir juego en Developer</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Visual Category Showcase */}
      <CategoryShowcase
        games={published}
        activeCategory={activeCategory}
        onSelectCategory={setActiveCategory}
      />

      {/* Catalog Grid */}
      <section aria-labelledby="cat-heading" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 id="cat-heading" className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-[#F5F7FF]">
              {activeCategory === 'Todos' ? 'Catálogo instantáneo' : `Juegos de ${activeCategory}`}
            </h2>
            <p className="text-xs text-slate-600 dark:text-[#9AA3B2]">
              Pasa el cursor sobre cualquier tarjeta con tráiler para previsualizar el gameplay en movimiento.
            </p>
          </div>
          <span className="text-xs font-mono-tabular text-slate-500 dark:text-[#9AA3B2]">
            {filtered.length} {filtered.length === 1 ? 'título publicado' : 'títulos publicados'}
          </span>
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-72 rounded-2xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 nexus-shimmer"
              />
            ))}
          </div>
        ) : published.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 p-10 text-center space-y-4">
            <p className="text-base font-bold text-slate-900 dark:text-[#F5F7FF]">
              El catálogo público espera su primer lanzamiento real
            </p>
            <p className="text-xs text-slate-500 dark:text-[#9AA3B2] max-w-md mx-auto">
              Todos los juegos y estadísticas de Nexus Arcade provienen exclusivamente de lanzamientos reales verificados en Firestore.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate({ page: 'studio' })}
                className="px-4 py-2 rounded-xl bg-[#7C5CFF] text-white text-xs font-semibold hover:bg-[#6A48EE]"
              >
                Crear juego en Studio
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'dev-console' })}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-white/15 text-xs font-semibold text-slate-800 dark:text-[#F5F7FF]"
              >
                Panel Developer
              </button>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-900 dark:text-[#F5F7FF]">
              No hay juegos publicados en esta categoría o búsqueda.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setActiveCategory('Todos');
              }}
              className="px-4 py-2 rounded-lg bg-[#7C5CFF] text-white text-xs font-semibold"
            >
              Limpiar filtros
            </button>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((game) => (
              <GameCard
                key={game.id}
                game={game}
                onPlay={(id) => onNavigate({ page: 'game', gameId: id })}
                onOpenDeveloper={(devId) => onNavigate({ page: 'developer', developerId: devId })}
              />
            ))}
          </div>
        )}
      </section>

      {/* Curated Discovery Lanes (shown when real published games exist) */}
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
        <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#22D3EE]" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-[#F5F7FF]">
                Recién comentados
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'explore', category: 'Todos' })}
              className="text-xs font-semibold text-[#7C5CFF] hover:underline whitespace-nowrap"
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
                  className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-white/10 hover:border-[#7C5CFF]/60 text-left transition-colors"
                >
                  <img
                    src={g.thumbnailUrl}
                    alt={g.title}
                    referrerPolicy="no-referrer"
                    className="w-16 h-10 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-[#F5F7FF] truncate">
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
    <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 p-5 space-y-4">
      <div>
        <h3 className="text-base font-bold text-slate-900 dark:text-[#F5F7FF]">{title}</h3>
        <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">{subtitle}</p>
      </div>
      <div className="divide-y divide-slate-100 dark:divide-white/5">
        {games.map((g, idx) => (
          <button
            key={g.id}
            type="button"
            onClick={() => onPlay(g.id)}
            className="w-full py-3 flex items-center justify-between gap-3 text-left hover:opacity-85 transition-opacity"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-xs font-mono-tabular font-semibold text-slate-400 dark:text-[#9AA3B2] w-4">
                {idx + 1}.
              </span>
              <img
                src={g.thumbnailUrl}
                alt={g.title}
                referrerPolicy="no-referrer"
                className="w-14 h-8 rounded-lg object-cover shrink-0"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-[#F5F7FF] truncate">
                  {g.title}
                </p>
                <p className="text-xs text-slate-500 dark:text-[#9AA3B2] truncate">
                  {g.category} · {formatCompactNumber(g.playsCount)} plays
                </p>
              </div>
            </div>
            <span className="text-xs font-mono-tabular font-semibold text-[#A3E635] shrink-0">
              {getAverageRating(g.ratingSum, g.ratingCount).toFixed(1)}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
