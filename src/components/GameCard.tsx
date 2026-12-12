import { Gamepad2 } from 'lucide-react';
import React, { useState } from 'react';
import { BentoSize, GameRecord } from '../types/arcade';
import { extractYouTubeEmbedUrl, isDirectVideoUrl } from '../utils/mediaProcessor';

interface GameCardProps {
  game: GameRecord;
  allowBento?: boolean;
  effectiveBentoSize?: BentoSize;
  onPlay: (gameId: string) => void;
  onOpenDeveloper?: (developerId: string) => void;
}

function getBentoSpanClass(size: BentoSize | undefined, allowBento?: boolean): string {
  if (!allowBento) return '';
  switch (size) {
    case '2x2':
      return 'sm:col-span-2 sm:row-span-2';
    case '3x2':
      return 'sm:col-span-2 lg:col-span-3 sm:row-span-2';
    case '1x2':
      return 'sm:col-span-2';
    default:
      return '';
  }
}

export function GameCard({
  game,
  allowBento = false,
  effectiveBentoSize,
  onPlay,
}: GameCardProps) {
  const [imgError, setImgError] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const resolvedBento = effectiveBentoSize ?? game.bentoSize;
  const directVideo = game.trailerUrl && isDirectVideoUrl(game.trailerUrl) ? game.trailerUrl : null;
  const ytEmbed = game.trailerUrl && !directVideo ? extractYouTubeEmbedUrl(game.trailerUrl) : null;
  const isLargeBento = allowBento && (resolvedBento === '2x2' || resolvedBento === '3x2');

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: Math.round(-y * 4 * 10) / 10, ry: Math.round(x * 4 * 10) / 10 });
  };

  const resetHover = () => {
    setHovered(false);
    setTilt({ rx: 0, ry: 0 });
  };

  return (
    <button
      type="button"
      onClick={() => onPlay(game.id)}
      onMouseEnter={() => setHovered(true)}
      onMouseMove={handleMouseMove}
      onMouseLeave={resetHover}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      aria-label={`Jugar ${game.title}`}
      style={{
        transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
      }}
      className={`group relative rounded-2xl bg-[#0F172A] border border-[#E6ECF5] dark:border-white/10 hover:border-[#FF5A36]/80 hover:-translate-y-1 hover:shadow-[0_14px_34px_-12px_rgba(255,90,54,0.34)] transition-all duration-200 overflow-hidden text-left block w-full ${
        allowBento ? 'h-full min-h-[168px]' : 'aspect-16/9'
      } ${getBentoSpanClass(resolvedBento, allowBento)}`}
    >
      {!imgError && game.thumbnailUrl ? (
        <img
          src={game.thumbnailUrl}
          alt={game.title}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#1E293B] to-[#0F172A] text-slate-300 p-4 text-center">
          <Gamepad2 className="w-8 h-8 text-[#FF5A36] mb-1.5" />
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
          className="absolute inset-0 w-full h-full object-cover z-10 pointer-events-none"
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

      <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/85 via-black/40 to-transparent z-20 pointer-events-none" />

      <div className="absolute bottom-2.5 left-3 right-3 z-20 pointer-events-none">
        <span
          className={`block font-extrabold text-white drop-shadow-sm truncate ${
            isLargeBento ? 'text-base sm:text-lg' : 'text-xs sm:text-sm'
          }`}
        >
          {game.title}
        </span>
      </div>
    </button>
  );
}
