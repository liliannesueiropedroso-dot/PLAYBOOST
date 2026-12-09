import { Flag, Maximize2, Minimize2, RotateCcw, ShieldCheck } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FEATURE_FLAGS } from '../config/featureFlags';
import { GameRecord, SdkEventLog } from '../types/arcade';
import { buildSandboxedGameHtml, injectPortalSdkIntoHtml } from '../utils/gameRuntimeHtml';

interface GameFrameProps {
  game: GameRecord;
  bundleHtml?: string | null;
  onReportClick: () => void;
  onSdkEvent?: (ev: SdkEventLog) => void;
}

const ENGINE_TIPS = [
  'El runtime ejecuta el juego aislado sin acceso a cookies ni al DOM principal.',
  'El SDK NexusPortal comunica eventos de partida mediante postMessage validado.',
  'Puedes usar pantalla completa para disfrutar la experiencia sin distracciones.',
];

export function GameFrame({ game, bundleHtml, onReportClick, onSdkEvent }: GameFrameProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [adStubBanner, setAdStubBanner] = useState<string | null>(null);

  const srcDoc = useMemo(() => {
    if (bundleHtml && bundleHtml.trim().length > 20) {
      return injectPortalSdkIntoHtml(bundleHtml, game.id);
    }
    return buildSandboxedGameHtml(game.runtimeKey, game.title, game.id);
  }, [bundleHtml, game.runtimeKey, game.title, game.id]);

  useEffect(() => {
    setReady(false);
    setLoadingProgress(25);
    const t1 = setTimeout(() => setLoadingProgress(72), 140);
    const t2 = setTimeout(() => {
      setLoadingProgress(100);
      setReady(true);
    }, 340);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [game.id, reloadNonce, bundleHtml]);

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      const data = event.data as {
        source?: string;
        type?: string;
        gameId?: string;
        payload?: Record<string, unknown>;
      };
      if (!data || data.source !== 'nexus-portal-sdk') return;
      if (data.gameId && data.gameId !== game.id) return;

      if (data.type === 'portal:adRequest') {
        setAdStubBanner(
          FEATURE_FLAGS.ads
            ? 'Mostrando anuncio patrocinado...'
            : 'Stub SDK: portal:adRequest capturado (anuncios desactivados)',
        );
        setTimeout(() => setAdStubBanner(null), 2600);
      }

      onSdkEvent?.({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toLocaleTimeString(),
        type: data.type || 'portal:event',
        payload: JSON.stringify(data.payload || {}),
      });
    };

    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [game.id, onSdkEvent]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && containerRef.current) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted iframes
    }
  };

  return (
    <div
      ref={containerRef}
      className="rounded-2xl overflow-hidden bg-[#0A0A12] border border-slate-200 dark:border-white/10 flex flex-col"
    >
      <div className="relative w-full h-[400px] sm:h-[520px] bg-[#0A0A12]">
        <iframe
          key={`${game.id}-${reloadNonce}-${bundleHtml ? 'bundle' : 'fallback'}`}
          title={`Runtime de ${game.title}`}
          srcDoc={srcDoc}
          sandbox="allow-scripts allow-pointer-lock"
          allow="fullscreen"
          className="w-full h-full border-0 block"
        />

        {!ready && (
          <div className="absolute inset-0 bg-[#0A0A12] flex flex-col items-center justify-center p-6 text-center z-20">
            <p className="text-sm font-semibold text-[#F5F7FF] mb-3">
              Cargando {game.title} en sandbox aislado...
            </p>
            <div className="w-64 h-2 rounded-full bg-white/10 overflow-hidden mb-3">
              <div
                className="h-full bg-[#7C5CFF] transition-all duration-200"
                style={{ width: `${loadingProgress}%` }}
              />
            </div>
            <p className="text-xs text-[#9AA3B2] max-w-sm">
              {ENGINE_TIPS[reloadNonce % ENGINE_TIPS.length]}
            </p>
          </div>
        )}

        {adStubBanner && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl bg-[#12121C] border border-[#22D3EE]/50 text-xs font-medium text-[#F5F7FF]">
            {adStubBanner}
          </div>
        )}
      </div>

      {/* Runtime Control Strip */}
      <div className="px-4 py-3 bg-[#12121C] border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-[#9AA3B2]">
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex items-center gap-1.5 text-[#A3E635] font-medium">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Sandbox seguro</span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular truncate">
            SDK {FEATURE_FLAGS.sdk ? 'Activo' : 'Stub'} · v{game.version}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 text-[#F5F7FF] hover:border-[#7C5CFF] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reiniciar</span>
          </button>

          <button
            type="button"
            onClick={onReportClick}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 text-[#FB7185] hover:border-[#FB7185] transition-colors"
          >
            <Flag className="w-3.5 h-3.5" />
            <span>Reportar</span>
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7C5CFF] text-white font-semibold hover:bg-[#6A48EE] transition-colors"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span>{isFullscreen ? 'Salir' : 'Pantalla completa'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
