import { BadgeCheck, Crown, Flame, Gamepad2, Star, Trophy, Users } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { fetchPublicCreators } from '../services/arcadeService';
import { AppRoute, DeveloperProfile, GameRecord } from '../types/arcade';
import { filterAndSortGames, formatCompactNumber, getAverageRating } from '../utils/catalog';

interface LeaderboardsViewProps {
  games: GameRecord[];
  onNavigate: (route: AppRoute) => void;
}

export function LeaderboardsView({ games, onNavigate }: LeaderboardsViewProps) {
  const [creators, setCreators] = useState<DeveloperProfile[]>([]);
  const [loadingCreators, setLoadingCreators] = useState(true);

  useEffect(() => {
    let active = true;
    void fetchPublicCreators().then((list) => {
      if (active) {
        setCreators(list);
        setLoadingCreators(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const published = filterAndSortGames(games, { onlyPublished: true });
  const topByPlays = [...published].sort((a, b) => b.playsCount - a.playsCount).slice(0, 10);
  const topByRating = [...published]
    .sort(
      (a, b) =>
        getAverageRating(b.ratingSum, b.ratingCount) - getAverageRating(a.ratingSum, a.ratingCount) ||
        b.ratingCount - a.ratingCount,
    )
    .slice(0, 10);

  const creatorStats = creators
    .map((creator) => {
      const studioGames = published.filter((g) => g.developerId === creator.uid);
      const computedPlays = studioGames.reduce((sum, g) => sum + g.playsCount, 0) || creator.totalPlays;
      return {
        ...creator,
        gamesCount: studioGames.length,
        computedPlays,
      };
    })
    .filter((c) => c.gamesCount > 0 || c.computedPlays > 0 || c.followersCount > 0)
    .sort((a, b) => b.computedPlays - a.computedPlays || b.followersCount - a.followersCount)
    .slice(0, 10);

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <div className="inline-flex items-center gap-2 text-xs font-bold text-[#FF5A36]">
          <Trophy className="w-4 h-4" />
          <span>CLASIFICACIÓN EN TIEMPO REAL</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
          Rankings de Playboost
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#9AA3B2]">
          Posiciones calculadas al 100% con partidas reales, valoraciones verificadas y seguidores en Firestore.
        </p>
      </div>

      {published.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-10 text-center space-y-4">
          <Trophy className="w-10 h-10 text-[#FF5A36] mx-auto" />
          <h2 className="text-lg font-bold text-[#0F172A] dark:text-[#F5F7FF]">
            Aún no hay clasificaciones disponibles
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#9AA3B2] max-w-md mx-auto">
            En cuanto se publiquen juegos en la plataforma, sus partidas y puntuaciones reales aparecerán en estas tablas.
          </p>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'studio' })}
            className="px-5 py-2.5 rounded-xl playboost-cta-gradient text-white text-xs font-bold"
          >
            Crear primer juego en Studio
          </button>
        </div>
      ) : (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Top Played */}
          <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-6 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame className="w-5 h-5 text-[#FF5A36]" />
                <h2 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
                  Más Jugados
                </h2>
              </div>
              <span className="text-xs font-mono-tabular text-slate-500">Top {topByPlays.length}</span>
            </div>

            <div className="divide-y divide-[#E6ECF5] dark:divide-white/5">
              {topByPlays.map((g, i) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onNavigate({ page: 'game', gameId: g.id })}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-[#F6F8FC] dark:hover:bg-white/5 px-2 rounded-xl transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold font-mono-tabular shrink-0 ${
                        i === 0
                          ? 'playboost-cta-gradient text-white'
                          : i === 1
                          ? 'bg-[#00C2FF]/15 text-[#00C2FF]'
                          : i === 2
                          ? 'bg-[#7C5CFF]/15 text-[#7C5CFF]'
                          : 'bg-slate-100 dark:bg-white/5 text-slate-500'
                      }`}
                    >
                      {i + 1}
                    </span>
                    <img
                      src={g.thumbnailUrl}
                      alt={g.title}
                      className="w-16 aspect-16/9 rounded-lg object-cover shrink-0 bg-slate-900"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#0F172A] dark:text-[#F5F7FF] truncate">
                        {g.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-[#9AA3B2] truncate">
                        {g.category} · {g.developerName}
                      </p>
                    </div>
                  </div>
                  <div className="text-right font-mono-tabular shrink-0">
                    <p className="text-sm font-bold text-[#0F172A] dark:text-[#F5F7FF]">
                      {formatCompactNumber(g.playsCount)}
                    </p>
                    <p className="text-[11px] text-slate-500">partidas</p>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Top Rated */}
          <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-6 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Star className="w-5 h-5 text-[#F59E0B] fill-[#F59E0B]" />
                <h2 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
                  Mejor Valorados
                </h2>
              </div>
              <span className="text-xs font-mono-tabular text-slate-500">Top {topByRating.length}</span>
            </div>

            <div className="divide-y divide-[#E6ECF5] dark:divide-white/5">
              {topByRating.map((g, i) => {
                const avg = getAverageRating(g.ratingSum, g.ratingCount);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onNavigate({ page: 'game', gameId: g.id })}
                    className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-[#F6F8FC] dark:hover:bg-white/5 px-2 rounded-xl transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold font-mono-tabular bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-[#9AA3B2] shrink-0">
                        {i + 1}
                      </span>
                      <img
                        src={g.thumbnailUrl}
                        alt={g.title}
                        className="w-16 aspect-16/9 rounded-lg object-cover shrink-0 bg-slate-900"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0F172A] dark:text-[#F5F7FF] truncate">
                          {g.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-[#9AA3B2] truncate">
                          {g.ratingCount} {g.ratingCount === 1 ? 'voto' : 'votos'} · {g.category}
                        </p>
                      </div>
                    </div>
                    <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F59E0B]/10 text-[#D97706] dark:text-[#FBBF24] font-mono-tabular text-xs font-bold shrink-0">
                      <Star className="w-3.5 h-3.5 fill-current" />
                      <span>{avg > 0 ? avg.toFixed(1) : '—'}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Top Creators */}
      <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-6 space-y-4 shadow-xs">
        <div className="flex items-center gap-2">
          <Crown className="w-5 h-5 text-[#7C5CFF]" />
          <h2 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
            Estudios y Creadores Destacados
          </h2>
        </div>

        {loadingCreators ? (
          <div className="h-28 rounded-xl bg-slate-100 dark:bg-[#0A0A12] nexus-shimmer" />
        ) : creatorStats.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">
            Los creadores aparecerán aquí conforme publiquen juegos o reciban partidas reales.
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {creatorStats.map((c) => (
              <button
                key={c.uid}
                type="button"
                onClick={() => onNavigate({ page: 'developer', developerId: c.uid })}
                className="flex items-center justify-between gap-3 p-4 rounded-xl border border-[#E6ECF5] dark:border-white/10 hover:border-[#FF5A36] text-left transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {c.avatarUrl ? (
                    <img
                      src={c.avatarUrl}
                      alt={c.username}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-[#7C5CFF]/15 text-[#7C5CFF] flex items-center justify-center font-bold shrink-0">
                      {c.username.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0F172A] dark:text-[#F5F7FF] inline-flex items-center gap-1 truncate">
                      <span className="truncate">{c.username}</span>
                      {c.isVerifiedDev && <BadgeCheck className="w-4 h-4 text-[#00C2FF] shrink-0" />}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-[#9AA3B2] inline-flex items-center gap-2 font-mono-tabular">
                      <span className="inline-flex items-center gap-1">
                        <Gamepad2 className="w-3 h-3" /> {c.gamesCount}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3 h-3" /> {formatCompactNumber(c.followersCount)}
                      </span>
                    </p>
                  </div>
                </div>
                <span className="text-xs font-mono-tabular font-bold text-[#FF5A36] shrink-0">
                  {formatCompactNumber(c.computedPlays)} plays
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
