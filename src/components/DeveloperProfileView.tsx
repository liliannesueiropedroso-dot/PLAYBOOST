import { ArrowLeft, BadgeCheck, UserCheck, UserPlus } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchDeveloperProfile, fetchIsFollowingDeveloper, toggleFollowDeveloper } from '../services/arcadeService';
import { AppRoute, DeveloperProfile, GameRecord } from '../types/arcade';
import { formatCompactNumber, getAverageRating } from '../utils/catalog';
import { GameCard } from './GameCard';

interface DeveloperProfileViewProps {
  developerId: string;
  allGames: GameRecord[];
  onNavigate: (route: AppRoute) => void;
}

export function DeveloperProfileView({
  developerId,
  allGames,
  onNavigate,
}: DeveloperProfileViewProps) {
  const { account, signInWithGoogle } = useAuth();
  const [profile, setProfile] = useState<DeveloperProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [following, setFollowing] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void fetchDeveloperProfile(developerId).then((res) => {
      if (active) {
        setProfile(res);
        setLoading(false);
      }
    });
    if (account) {
      void fetchIsFollowingDeveloper(account.uid, developerId).then((val) => {
        if (active) setFollowing(val);
      });
    }
    return () => {
      active = false;
    };
  }, [developerId, account]);

  const devGames = allGames.filter(
    (g) => g.developerId === developerId && g.status === 'published',
  );

  const totalPlays = devGames.reduce((sum, g) => sum + g.playsCount, 0) || profile?.totalPlays || 0;
  const ratingSamples = devGames.filter((g) => g.ratingCount > 0);
  const avgRating =
    ratingSamples.length > 0
      ? ratingSamples.reduce((acc, g) => acc + getAverageRating(g.ratingSum, g.ratingCount), 0) /
        ratingSamples.length
      : 0;

  const handleFollow = async () => {
    if (!account) {
      await signInWithGoogle();
      return;
    }
    const next = await toggleFollowDeveloper(account.uid, developerId, following);
    setFollowing(next);
    setProfile((prev) =>
      prev
        ? { ...prev, followersCount: Math.max(0, prev.followersCount + (next ? 1 : -1)) }
        : prev,
    );
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-44 rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 nexus-shimmer" />
        <div className="grid sm:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-64 rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 nexus-shimmer"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <button
        type="button"
        onClick={() => onNavigate({ page: 'home' })}
        className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-[#9AA3B2] hover:text-[#0F172A] dark:hover:text-[#F5F7FF]"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Volver al inicio</span>
      </button>

      <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            {profile?.avatarUrl && (
              <img
                src={profile.avatarUrl}
                alt={profile.username}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-2xl object-cover shrink-0 border border-[#E6ECF5] dark:border-white/10"
              />
            )}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
                  {profile?.username || 'Creador Playboost'}
                </h1>
                {profile?.isVerifiedDev && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#00C2FF]">
                    <BadgeCheck className="w-4 h-4" />
                    <span>Developer verificado</span>
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-600 dark:text-[#9AA3B2] max-w-2xl leading-relaxed">
                {profile?.bio || 'Estudio creador de juegos HTML5 integrados con Nexus Engine.'}
              </p>
              {profile?.badges && profile.badges.length > 0 && (
                <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">
                  Insignias: {profile.badges.join(' · ')}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleFollow()}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
              following
                ? 'bg-slate-200 dark:bg-white/10 text-[#0F172A] dark:text-[#F5F7FF]'
                : 'playboost-cta-gradient text-white shadow-sm'
            }`}
          >
            {following ? <UserCheck className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
            <span>{following ? 'Siguiendo' : 'Seguir estudio'}</span>
          </button>
        </div>

        {/* Full-width 4-column KPI strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-[#E6ECF5] dark:border-white/5">
          <div>
            <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">Juegos publicados</p>
            <p className="text-xl font-extrabold text-[#0F172A] dark:text-[#F5F7FF] font-mono-tabular">
              {devGames.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">Partidas totales</p>
            <p className="text-xl font-extrabold text-[#0F172A] dark:text-[#F5F7FF] font-mono-tabular">
              {formatCompactNumber(totalPlays)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">Valoración media</p>
            <p className="text-xl font-extrabold text-[#10B981] font-mono-tabular">
              {avgRating > 0 ? avgRating.toFixed(1) : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">Seguidores</p>
            <p className="text-xl font-extrabold text-[#0F172A] dark:text-[#F5F7FF] font-mono-tabular">
              {formatCompactNumber(profile?.followersCount || 0)}
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
          Catálogo del estudio
        </h2>
        {devGames.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-10 text-center text-sm text-slate-500 dark:text-[#9AA3B2]">
            Este perfil aún no tiene juegos publicados.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {devGames.map((g) => (
              <GameCard
                key={g.id}
                game={g}
                onPlay={(id) => onNavigate({ page: 'game', gameId: id })}
                onOpenDeveloper={(devId) => onNavigate({ page: 'developer', developerId: devId })}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
