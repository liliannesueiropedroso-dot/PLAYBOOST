import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Film,
  Gamepad2,
  Heart,
  Images,
  Play,
  Share2,
  Star,
  Terminal,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  fetchGameBundle,
  fetchGameComments,
  fetchUserGameInteraction,
  recordGamePlay,
  submitGameRating,
  submitModerationReport,
  toggleGameLike,
} from '../services/arcadeService';
import { AppRoute, CommentRecord, GameRecord, ReactionType, SdkEventLog } from '../types/arcade';
import { filterAndSortGames, formatCompactNumber, getAverageRating } from '../utils/catalog';
import { extractYouTubeEmbedUrl, isDirectVideoUrl } from '../utils/mediaProcessor';
import { soundFx } from '../utils/soundFx';
import { CommentsSection } from './CommentsSection';
import { ConfettiBurst } from './ConfettiBurst';
import { GameCard } from './GameCard';
import { GameFrame } from './GameFrame';

interface GameDetailViewProps {
  game: GameRecord;
  allGames: GameRecord[];
  onNavigate: (route: AppRoute) => void;
  onUpdateGameLocal: (updated: GameRecord) => void;
}

export function GameDetailView({
  game,
  allGames,
  onNavigate,
  onUpdateGameLocal,
}: GameDetailViewProps) {
  const { account, signInWithGoogle } = useAuth();
  const [bundleHtml, setBundleHtml] = useState<string | null>(null);
  const [stageMode, setStageMode] = useState<'play' | 'trailer' | 'gallery'>('play');
  const [galleryIdx, setGalleryIdx] = useState(0);
  const [comments, setComments] = useState<CommentRecord[]>([]);
  const [liked, setLiked] = useState(false);
  const [userRating, setUserRating] = useState<number | null>(null);
  const [confettiKey, setConfettiKey] = useState(0);
  const [copied, setCopied] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Comportamiento sospechoso');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSent, setReportSent] = useState(false);
  const [sdkEvents, setSdkEvents] = useState<SdkEventLog[]>([]);

  const screenshots = game.screenshots || [];
  const directTrailer = game.trailerUrl && isDirectVideoUrl(game.trailerUrl) ? game.trailerUrl : null;
  const ytTrailer = game.trailerUrl && !directTrailer ? extractYouTubeEmbedUrl(game.trailerUrl) : null;
  const hasTrailer = Boolean(directTrailer || ytTrailer);

  useEffect(() => {
    let active = true;
    setStageMode('play');
    setGalleryIdx(0);
    setBundleHtml(null);

    void fetchGameBundle(game.id).then((html) => {
      if (active) setBundleHtml(html);
    });
    void fetchGameComments(game.id).then((list) => {
      if (active) setComments(list);
    });
    if (account) {
      void fetchUserGameInteraction(game.id, account.uid).then((state) => {
        if (active) {
          setLiked(state.liked);
          setUserRating(state.rating);
        }
      });
      void recordGamePlay(game);
    }
    return () => {
      active = false;
    };
  }, [game.id, account]);

  const avgRating = getAverageRating(game.ratingSum, game.ratingCount);
  const related = filterAndSortGames(allGames, { category: game.category, onlyPublished: true })
    .filter((g) => g.id !== game.id)
    .slice(0, 3);

  const handleToggleLike = async () => {
    if (!account) {
      await signInWithGoogle();
      return;
    }
    const nextLiked = !liked;
    setLiked(nextLiked);
    onUpdateGameLocal({
      ...game,
      likesCount: Math.max(0, game.likesCount + (nextLiked ? 1 : -1)),
    });
    if (nextLiked) {
      setConfettiKey((k) => k + 1);
      soundFx.playPop(680);
    }
    await toggleGameLike(game, account.uid, liked);
  };

  const handleRate = async (score: number) => {
    if (!account) {
      await signInWithGoogle();
      return;
    }
    const prev = userRating;
    setUserRating(score);
    const deltaSum = prev ? score - prev : score;
    const deltaCount = prev ? 0 : 1;
    onUpdateGameLocal({
      ...game,
      ratingSum: game.ratingSum + deltaSum,
      ratingCount: game.ratingCount + deltaCount,
    });
    soundFx.playPop(560);
    await submitGameRating(game, account.uid, score, prev);
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account) {
      await signInWithGoogle();
      return;
    }
    await submitModerationReport({
      targetType: 'game',
      targetId: game.id,
      gameId: game.id,
      reporterId: account.uid,
      reason: reportReason,
      details: reportDetails,
    });
    setReportSent(true);
    setTimeout(() => {
      setReportOpen(false);
      setReportSent(false);
      setReportDetails('');
    }, 1200);
  };

  return (
    <div className="space-y-8">
      <ConfettiBurst triggerKey={confettiKey} />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onNavigate({ page: 'home' })}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-[#9AA3B2] hover:text-slate-900 dark:hover:text-[#F5F7FF] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver al catálogo</span>
        </button>

        <div className="flex items-center gap-2">
          {(hasTrailer || screenshots.length > 0) && (
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#12121C] border border-slate-200 dark:border-white/10">
              <button
                type="button"
                onClick={() => setStageMode('play')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold ${
                  stageMode === 'play'
                    ? 'bg-[#7C5CFF] text-white'
                    : 'text-slate-600 dark:text-[#9AA3B2]'
                }`}
              >
                <Play className="w-3.5 h-3.5" />
                <span>Jugar</span>
              </button>
              {hasTrailer && (
                <button
                  type="button"
                  onClick={() => setStageMode('trailer')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold ${
                    stageMode === 'trailer'
                      ? 'bg-[#7C5CFF] text-white'
                      : 'text-slate-600 dark:text-[#9AA3B2]'
                  }`}
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>Tráiler</span>
                </button>
              )}
              {screenshots.length > 0 && (
                <button
                  type="button"
                  onClick={() => setStageMode('gallery')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold ${
                    stageMode === 'gallery'
                      ? 'bg-[#7C5CFF] text-white'
                      : 'text-slate-600 dark:text-[#9AA3B2]'
                  }`}
                >
                  <Images className="w-3.5 h-3.5" />
                  <span>Galería ({screenshots.length})</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Interactive Stage: Play / Trailer / Screenshots */}
      {stageMode === 'play' && (
        <GameFrame
          game={game}
          bundleHtml={bundleHtml}
          onReportClick={() => setReportOpen(true)}
          onSdkEvent={(ev) => setSdkEvents((prev) => [ev, ...prev].slice(0, 5))}
        />
      )}

      {stageMode === 'trailer' && hasTrailer && (
        <div className="rounded-2xl overflow-hidden bg-[#0A0A12] border border-slate-200 dark:border-white/10">
          <div className="relative w-full h-[400px] sm:h-[520px]">
            {directTrailer ? (
              <video
                src={directTrailer}
                controls
                autoPlay
                playsInline
                className="w-full h-full object-contain bg-black"
              />
            ) : (
              ytTrailer && (
                <iframe
                  src={ytTrailer.replace('mute=1', 'mute=0').replace('controls=0', 'controls=1')}
                  title={`Tráiler oficial de ${game.title}`}
                  allow="autoplay; encrypted-media; fullscreen"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              )
            )}
          </div>
        </div>
      )}

      {stageMode === 'gallery' && screenshots.length > 0 && (
        <div className="rounded-2xl overflow-hidden bg-[#0A0A12] border border-slate-200 dark:border-white/10 p-4 space-y-4">
          <div className="relative aspect-16/9 max-h-[480px] mx-auto rounded-xl overflow-hidden bg-black">
            <img
              src={screenshots[galleryIdx]}
              alt={`${game.title} captura ${galleryIdx + 1}`}
              className="w-full h-full object-contain"
            />
            {screenshots.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Captura anterior"
                  onClick={() =>
                    setGalleryIdx((i) => (i - 1 + screenshots.length) % screenshots.length)
                  }
                  className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/70 text-white hover:bg-[#7C5CFF]"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  aria-label="Captura siguiente"
                  onClick={() => setGalleryIdx((i) => (i + 1) % screenshots.length)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/70 text-white hover:bg-[#7C5CFF]"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}
          </div>
          <div className="flex items-center justify-center gap-2 overflow-x-auto pb-1">
            {screenshots.map((shot, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setGalleryIdx(i)}
                className={`w-24 aspect-16/9 rounded-lg overflow-hidden border-2 shrink-0 ${
                  i === galleryIdx ? 'border-[#7C5CFF]' : 'border-transparent opacity-60 hover:opacity-100'
                }`}
              >
                <img src={shot} alt={`Miniatura ${i + 1}`} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Title + Social Bar + Full Metadata */}
      <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-[#F5F7FF]">
              {game.title}
            </h1>
            <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">
              Desarrollado por{' '}
              <button
                type="button"
                onClick={() => onNavigate({ page: 'developer', developerId: game.developerId })}
                className="font-semibold text-[#7C5CFF] dark:text-[#22D3EE] hover:underline"
              >
                {game.developerName}
              </button>
              {' · '}
              <span className="font-mono-tabular">{formatCompactNumber(game.playsCount)} partidas</span>
              {' · '}
              <span>{game.category}</span>
              {' · '}
              <span className="font-mono-tabular">v{game.version}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleToggleLike()}
              aria-pressed={liked}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-semibold transition-colors font-mono-tabular ${
                liked
                  ? 'bg-[#FB7185]/15 border-[#FB7185] text-[#FB7185]'
                  : 'border-slate-300 dark:border-white/15 text-slate-700 dark:text-[#F5F7FF] hover:border-[#FB7185]'
              }`}
            >
              <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
              <span>{formatCompactNumber(game.likesCount)}</span>
            </button>

            <div className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-white/15">
              {[1, 2, 3, 4, 5].map((star) => {
                const filled = (userRating ?? Math.round(avgRating)) >= star;
                return (
                  <button
                    key={star}
                    type="button"
                    aria-label={`Calificar con ${star} estrellas`}
                    onClick={() => void handleRate(star)}
                    className="p-0.5 hover:scale-110 transition-transform"
                  >
                    <Star
                      className={`w-4 h-4 ${
                        filled ? 'text-[#A3E635] fill-[#A3E635]' : 'text-slate-400 dark:text-slate-600'
                      }`}
                    />
                  </button>
                );
              })}
              <span className="ml-1.5 text-xs font-mono-tabular font-semibold text-slate-900 dark:text-[#F5F7FF]">
                {avgRating.toFixed(1)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => void handleShare()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-[#F5F7FF] hover:border-[#7C5CFF] transition-colors"
            >
              {copied ? <Check className="w-4 h-4 text-[#A3E635]" /> : <Share2 className="w-4 h-4" />}
              <span>{copied ? 'Enlace copiado' : 'Compartir'}</span>
            </button>
          </div>
        </div>

        <p className="text-sm text-slate-600 dark:text-[#9AA3B2] leading-relaxed max-w-3xl whitespace-pre-line">
          {game.description}
        </p>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-100 dark:border-white/5 text-xs">
          <div>
            <p className="text-slate-400 dark:text-[#9AA3B2] mb-1">Controles</p>
            <p className="font-medium text-slate-800 dark:text-[#F5F7FF] inline-flex items-center gap-1.5">
              <Gamepad2 className="w-3.5 h-3.5 text-[#22D3EE]" />
              <span>{game.controls || 'Teclado / Ratón'}</span>
            </p>
          </div>
          <div>
            <p className="text-slate-400 dark:text-[#9AA3B2] mb-1">Orientación y edad</p>
            <p className="font-medium text-slate-800 dark:text-[#F5F7FF]">
              {game.orientation || 'landscape'} · {game.ageRating || 'all'}
            </p>
          </div>
          <div>
            <p className="text-slate-400 dark:text-[#9AA3B2] mb-1">Idiomas</p>
            <p className="font-medium text-slate-800 dark:text-[#F5F7FF]">
              {(game.languages || ['Español']).join(', ')}
            </p>
          </div>
          <div>
            <p className="text-slate-400 dark:text-[#9AA3B2] mb-1">Motor y SDK</p>
            <p className="font-mono-tabular font-medium text-slate-800 dark:text-[#F5F7FF]">
              {game.engineVersion || 'Nexus Engine'} · {game.sdkVersion || '0.9.0-stub'}
            </p>
          </div>
        </div>

        {screenshots.length > 0 && stageMode === 'play' && (
          <div className="pt-4 border-t border-slate-100 dark:border-white/5 space-y-2">
            <p className="text-xs font-semibold text-slate-700 dark:text-[#F5F7FF]">
              Capturas del juego
            </p>
            <div className="flex items-center gap-3 overflow-x-auto pb-1">
              {screenshots.map((shot, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setGalleryIdx(idx);
                    setStageMode('gallery');
                  }}
                  className="w-40 aspect-16/9 rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 hover:border-[#7C5CFF] shrink-0"
                >
                  <img
                    src={shot}
                    alt={`${game.title} captura ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          </div>
        )}

        {sdkEvents.length > 0 && (
          <div className="pt-3 border-t border-slate-100 dark:border-white/5 flex items-center gap-2 text-xs text-slate-500 dark:text-[#9AA3B2] font-mono-tabular overflow-x-auto">
            <Terminal className="w-3.5 h-3.5 text-[#22D3EE] shrink-0" />
            <span className="whitespace-nowrap">
              Último evento SDK: {sdkEvents[0].type} ({sdkEvents[0].timestamp})
            </span>
          </div>
        )}
      </section>

      {/* Report Modal */}
      {reportOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-dialog-title"
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
        >
          <form
            onSubmit={(e) => void handleReportSubmit(e)}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/15 p-6 space-y-4"
          >
            <h2 id="report-dialog-title" className="text-lg font-bold text-slate-900 dark:text-[#F5F7FF]">
              Reportar {game.title}
            </h2>
            <div className="space-y-1">
              <label htmlFor="report-reason" className="text-xs font-medium text-slate-600 dark:text-[#9AA3B2]">
                Motivo del reporte
              </label>
              <select
                id="report-reason"
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="w-full rounded-xl bg-slate-50 dark:bg-[#0A0A12] border border-slate-200 dark:border-white/10 p-2.5 text-sm text-slate-900 dark:text-[#F5F7FF]"
              >
                <option value="Comportamiento sospechoso">Comportamiento sospechoso</option>
                <option value="Contenido inapropiado">Contenido inapropiado</option>
                <option value="Error crítico o pantalla en blanco">Error crítico o pantalla en blanco</option>
                <option value="Infracción de derechos (DMCA)">Infracción de derechos (DMCA)</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="report-details" className="text-xs font-medium text-slate-600 dark:text-[#9AA3B2]">
                Detalles opcionales
              </label>
              <textarea
                id="report-details"
                rows={3}
                maxLength={400}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Describe brevemente el problema..."
                className="w-full rounded-xl bg-slate-50 dark:bg-[#0A0A12] border border-slate-200 dark:border-white/10 p-2.5 text-sm text-slate-900 dark:text-[#F5F7FF]"
              />
            </div>
            {reportSent && (
              <p className="text-xs text-[#A3E635] font-semibold">
                Reporte enviado al equipo de moderación.
              </p>
            )}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-[#F5F7FF]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#FB7185] text-white text-xs font-semibold"
              >
                Enviar reporte
              </button>
            </div>
          </form>
        </div>
      )}

      <CommentsSection
        game={game}
        comments={comments}
        onCommentAdded={(newC) => {
          setComments((prev) => [newC, ...prev]);
          onUpdateGameLocal({ ...game, commentsCount: game.commentsCount + 1 });
        }}
        onReactionUpdated={(commentId: string, reaction: ReactionType) => {
          setComments((prev) =>
            prev.map((c) =>
              c.id === commentId
                ? {
                    ...c,
                    reactions: { ...c.reactions, [reaction]: c.reactions[reaction] + 1 },
                  }
                : c,
            ),
          );
        }}
        onConfetti={() => setConfettiKey((k) => k + 1)}
      />

      {related.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-slate-900 dark:text-[#F5F7FF]">
            Juegos relacionados en {game.category}
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {related.map((g) => (
              <GameCard
                key={g.id}
                game={g}
                onPlay={(id) => onNavigate({ page: 'game', gameId: id })}
                onOpenDeveloper={(devId) => onNavigate({ page: 'developer', developerId: devId })}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
