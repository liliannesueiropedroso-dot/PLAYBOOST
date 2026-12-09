import { Film, Gamepad2, Images, Play, Star } from 'lucide-react';
import React, { useState } from 'react';
import { GameRecord } from '../types/arcade';
import { formatCompactNumber, getAverageRating } from '../utils/catalog';
import { extractYouTubeEmbedUrl, isDirectVideoUrl } from '../utils/mediaProcessor';

interface GameCardProps {
  game: GameRecord;
  onPlay: (gameId: string) => void;
  onOpenDeveloper: (developerId: string) => void;
}

export function GameCard({ game, onPlay, onOpenDeveloper }: GameCardProps) {
  const [imgError, setImgError] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const rating = getAverageRating(game.ratingSum, game.ratingCount);
  const directVideo = game.trailerUrl && isDirectVideoUrl(game.trailerUrl) ? game.trailerUrl : null;
  const ytEmbed = game.trailerUrl && !directVideo ? extractYouTubeEmbedUrl(game.trailerUrl) : null;
  const hasTrailer = Boolean(directVideo || ytEmbed);
  const screenshotsCount = game.screenshots?.length || 0;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: Math.round(-y * 5 * 10) / 10, ry: Math.round(x * 5 * 10) / 10 });
  };

  const resetHover = () => {
    setHovered(false);
    setTilt({ rx: 0, ry: 0 });
  };

  return (
    <article
      onMouseEnter={() => setHovered(true)}
      onMouseMove={handleMouseMove}
      onMouseLeave={resetHover}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      style={{
        transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
      }}
      className="group rounded-2xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 hover:border-[#7C5CFF]/70 hover:shadow-[0_12px_36px_-12px_rgba(124,92,255,0.45)] transition-all duration-200 overflow-hidden flex flex-col"
    >
      <div className="relative aspect-16/9 bg-[#0A0A12] overflow-hidden">
        {!imgError && game.thumbnailUrl ? (
          <img
            src={game.thumbnailUrl}
            alt={game.title}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#161627] to-[#0A0A12] text-[#9AA3B2] p-4 text-center">
            <Gamepad2 className="w-8 h-8 text-[#7C5CFF] mb-2" />
            <span className="text-sm font-semibold text-[#F5F7FF]">{game.title}</span>
          </div>
        )}

        {/* Hover-to-play Trailer Video */}
        {hovered && directVideo && (
          <video
            src={directVideo}
            autoPlay
            muted
            loop
            playsInline
            aria-label={`Tráiler de ${game.title}`}
            className="absolute inset-0 w-full h-full object-cover z-10"
          />
        )}

        {hovered && !directVideo && ytEmbed && (
          <iframe
            src={ytEmbed}
            title={`Tráiler de ${game.title}`}
            allow="autoplay; encrypted-media"
            className="absolute inset-0 w-full h-full border-0 z-10 pointer-events-none"
          />
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent z-20 pointer-events-none" />

        {/* Subtle media presence indicator */}
        {(hasTrailer || screenshotsCount > 0) && (
          <div className="absolute top-3 right-3 z-20 flex items-center gap-2 text-[11px] font-medium text-white/90 bg-black/60 backdrop-blur-sm px-2.5 py-1 rounded-lg pointer-events-none">
            {hasTrailer && (
              <span className="inline-flex items-center gap-1 text-[#22D3EE]">
                <Film className="w-3 h-3" />
                <span>Tráiler</span>
              </span>
            )}
            {screenshotsCount > 0 && (
              <span className="inline-flex items-center gap-1">
                <Images className="w-3 h-3 text-[#A3E635]" />
                <span>{screenshotsCount}</span>
              </span>
            )}
          </div>
        )}

        <div className="absolute bottom-3 left-3 right-3 z-20 flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-200 truncate">
            {game.badge !== 'none' ? `${game.badge} · ` : ''}
            {game.category}
          </span>
          <button
            type="button"
            onClick={() => onPlay(game.id)}
            aria-label={`Jugar ${game.title}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7C5CFF] text-white text-xs font-semibold hover:bg-[#6A48EE] transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Jugar</span>
          </button>
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1">
          <h3 className="text-base font-bold text-slate-900 dark:text-[#F5F7FF] truncate">
            <button
              type="button"
              onClick={() => onPlay(game.id)}
              className="text-left hover:text-[#7C5CFF] transition-colors w-full truncate"
            >
              {game.title}
            </button>
          </h3>
          <p className="text-xs text-slate-600 dark:text-[#9AA3B2] line-clamp-2 leading-relaxed">
            {game.shortDescription || game.description}
          </p>
        </div>

        <div className="pt-2 border-t border-slate-100 dark:border-white/5 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-[#9AA3B2]">
          <button
            type="button"
            onClick={() => onOpenDeveloper(game.developerId)}
            className="hover:text-slate-900 dark:hover:text-[#F5F7FF] transition-colors truncate"
          >
            {game.developerName}
          </button>
          <div className="flex items-center gap-2 font-mono-tabular shrink-0">
            <span className="inline-flex items-center gap-1 text-slate-800 dark:text-[#F5F7FF]">
              <Star className="w-3.5 h-3.5 text-[#A3E635] fill-[#A3E635]" />
              {rating > 0 ? rating.toFixed(1) : 'Nuevo'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatCompactNumber(game.playsCount)} plays</span>
          </div>
        </div>
      </div>
    </article>
  );
}
