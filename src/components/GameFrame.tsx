import { AlertTriangle, Flag, Maximize2, Minimize2, RotateCcw, ShieldCheck } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FEATURE_FLAGS } from '../config/featureFlags';
import { GameRecord, SdkEventLog } from '../types/arcade';
import {
  detectVendorRepairNeeds,
  prepareSandboxedGameHtml,
} from '../utils/gameRuntimeHtml';

const vendorCache: { pixi?: string; three?: string } = {};

interface GameFrameProps {
  game: GameRecord;
  bundleHtml?: string | null;
  bundleLoading?: boolean;
  onReportClick: () => void;
  onSdkEvent?: (ev: SdkEventLog) => void;
}

const ENGINE_TIPS = [
  'El runtime ejecuta el juego aislado sin acceso a cookies ni al DOM principal.',
  'El SDK NexusPortal comunica eventos de partida mediante postMessage validado.',
  'Puedes usar pantalla completa para disfrutar la experiencia sin distracciones.',
];

export function GameFrame({
  game,
  bundleHtml,
  bundleLoading = false,
  onReportClick,
  onSdkEvent,
}: GameFrameProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [cssFullscreen, setCssFullscreen] = useState(false);
  const [adStubBanner, setAdStubBanner] = useState<string | null>(null);
  const [vendorsReady, setVendorsReady] = useState<{ pixi?: string; three?: string }>({});

  const isFullscreen = isNativeFullscreen || cssFullscreen;
  const hasValidBundle = Boolean(bundleHtml && bundleHtml.trim().length >= 20);
  const repairNeeds = useMemo(
    () =>
      bundleHtml
        ? detectVendorRepairNeeds(bundleHtml)
        : { needsPixi: false, needsThree: false, needsRuntimeFix: false },
    [bundleHtml],
  );
  const waitingVendorRepair =
    (repairNeeds.needsPixi && !vendorsReady.pixi) ||
    (repairNeeds.needsThree && !vendorsReady.three);

  useEffect(() => {
    let active = true;
    if (!repairNeeds.needsPixi && !repairNeeds.needsThree) return;

    const loadVendors = async () => {
      const next: { pixi?: string; three?: string } = {};
      if (repairNeeds.needsPixi) {
        if (vendorCache.pixi) {
          next.pixi = vendorCache.pixi;
        } else {
          try {
            const res = await fetch('/vendor/pixi.min.js');
            if (res.ok) {
              vendorCache.pixi = await res.text();
              next.pixi = vendorCache.pixi;
            }
          } catch {
            // Keep graceful fallback
          }
        }
      }
      if (repairNeeds.needsThree) {
        if (vendorCache.three) {
          next.three = vendorCache.three;
        } else {
          try {
            const res = await fetch('/vendor/three.min.js');
            if (res.ok) {
              vendorCache.three = await res.text();
              next.three = vendorCache.three;
            }
          } catch {
            // Keep graceful fallback
          }
        }
      }
      if (active) setVendorsReady(next);
    };
    void loadVendors();
    return () => {
      active = false;
    };
  }, [repairNeeds.needsPixi, repairNeeds.needsThree]);

  const srcDoc = useMemo(() => {
    if (!hasValidBundle || !bundleHtml || waitingVendorRepair) return '';
    return prepareSandboxedGameHtml(bundleHtml, game.id, vendorsReady);
  }, [bundleHtml, hasValidBundle, game.id, vendorsReady, waitingVendorRepair]);

  useEffect(() => {
    if (bundleLoading || !hasValidBundle || waitingVendorRepair) {
      setReady(false);
      setLoadingProgress(bundleLoading || waitingVendorRepair ? 45 : 0);
      return;
    }
    setReady(false);
    setLoadingProgress(35);
    const t1 = setTimeout(() => setLoadingProgress(80), 120);
    const t2 = setTimeout(() => {
      setLoadingProgress(100);
      setReady(true);
    }, 320);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [game.id, reloadNonce, bundleHtml, bundleLoading, hasValidBundle, waitingVendorRepair]);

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
      const active = document.fullscreenElement === containerRef.current;
      setIsNativeFullscreen(active);
      if (!active) setCssFullscreen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && cssFullscreen) {
        setCssFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [cssFullscreen]);

  const toggleFullscreen = async () => {
    if (isFullscreen) {
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {
          // Ignore exitFullscreen error
        }
      }
      setCssFullscreen(false);
      return;
    }

    try {
      if (containerRef.current?.requestFullscreen) {
        await containerRef.current.requestFullscreen();
        return;
      }
    } catch {
      // Fallback to CSS fullscreen when native API is restricted by outer iframe
    }
    setCssFullscreen(true);
  };

  return (
    <div
      ref={containerRef}
      data-fullscreen={isFullscreen ? 'true' : 'false'}
      className={
        isFullscreen
          ? 'fixed inset-0 z-[9999] w-screen h-screen rounded-none overflow-hidden bg-black flex flex-col'
          : 'rounded-2xl overflow-hidden bg-[#0A0A12] border border-[#E6ECF5] dark:border-white/10 shadow-md flex flex-col fullscreen:w-screen fullscreen:h-screen fullscreen:rounded-none fullscreen:bg-black'
      }
    >
      <div
        className={
          isFullscreen
            ? 'relative w-full flex-1 min-h-0 bg-black'
            : 'relative w-full h-[420px] sm:h-[540px] bg-[#0A0A12]'
        }
      >
        {hasValidBundle && srcDoc ? (
          <iframe
            key={`${game.id}-${reloadNonce}`}
            title={`Runtime de ${game.title}`}
            srcDoc={srcDoc}
            sandbox="allow-scripts allow-pointer-lock"
            allow="fullscreen"
            className="w-full h-full border-0 block"
          />
        ) : !bundleLoading && !waitingVendorRepair ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center gap-3 text-slate-300">
            <AlertTriangle className="w-9 h-9 text-[#FF5A36]" />
            <p className="text-sm font-bold text-white">
              El paquete HTML5 de {game.title} no está disponible en Firestore
            </p>
            <p className="text-xs text-slate-400 max-w-md">
              Asegúrate de que el desarrollador haya subido el archivo .zip o compilado el proyecto desde Nexus Studio 1.2.
            </p>
          </div>
        ) : null}

        {(bundleLoading || waitingVendorRepair || (hasValidBundle && !ready)) && (
          <div className="absolute inset-0 bg-[#0A0A12] flex flex-col items-center justify-center p-6 text-center z-20">
            <p className="text-sm font-bold text-[#F5F7FF] mb-3">
              Cargando {game.title} en sandbox aislado...
            </p>
            <div className="w-64 h-2 rounded-full bg-white/10 overflow-hidden mb-3">
              <div
                className="h-full playboost-cta-gradient transition-all duration-200"
                style={{ width: `${loadingProgress}%` }}
              />
            </div>
            <p className="text-xs text-[#9AA3B2] max-w-sm">
              {ENGINE_TIPS[reloadNonce % ENGINE_TIPS.length]}
            </p>
          </div>
        )}

        {adStubBanner && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl bg-[#12121C] border border-[#00C2FF]/50 text-xs font-medium text-[#F5F7FF]">
            {adStubBanner}
          </div>
        )}
      </div>

      {/* Runtime Control Strip */}
      <div
        className={`bg-[#12121C] border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-[#9AA3B2] shrink-0 ${
          isFullscreen ? 'px-4 py-2' : 'px-4 py-3'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex items-center gap-1.5 text-[#10B981] font-semibold">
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
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 text-[#F5F7FF] hover:border-[#00C2FF] transition-colors"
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
            aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
            onClick={() => void toggleFullscreen()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg playboost-cta-gradient text-white font-bold transition-transform hover:scale-105"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span>{isFullscreen ? 'Salir' : 'Pantalla completa'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
