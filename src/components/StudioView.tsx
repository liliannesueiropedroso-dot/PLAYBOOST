import {
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  Globe,
  Layers,
  Link2,
  Maximize2,
  Minimize2,
  RefreshCw,
  Rocket,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NexusEngineApp, type NexusPublishPayload } from '@nexus/engine/editor';
import { ENGINE_VERSION } from '../config/featureFlags';
import { AppRoute } from '../types/arcade';
import { scanGameSource } from '../utils/moderation';
import {
  buildStudioExportDraft,
  normalizeExternalEngineUrl,
  parseExternalStudioMessage,
  type StudioExportDraft,
} from '../utils/studioBridge';
import { processUploadedGameZip, type ProcessedZipBundle } from '../utils/zipBundleProcessor';

const ENGINE_URL_STORAGE_KEY = 'playboost_external_engine_url_v1';

interface StudioViewProps {
  onStudioExportReady: (draft: StudioExportDraft) => void;
  onNavigate: (route: AppRoute) => void;
}

export function StudioView({ onStudioExportReady, onNavigate }: StudioViewProps) {
  const studioContainerRef = useRef<HTMLDivElement>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [cssFullscreen, setCssFullscreen] = useState(false);
  const isFullscreen = isNativeFullscreen || cssFullscreen;

  const [externalEngineUrl, setExternalEngineUrl] = useState<string>(() => {
    try {
      const saved = window.localStorage.getItem(ENGINE_URL_STORAGE_KEY);
      return saved ? normalizeExternalEngineUrl(saved) || '' : '';
    } catch {
      return '';
    }
  });
  const [engineSourceOpen, setEngineSourceOpen] = useState(false);
  const [engineUrlDraft, setEngineUrlDraft] = useState(externalEngineUrl);
  const [engineReloadNonce, setEngineReloadNonce] = useState(0);

  const externalOrigin = useMemo(() => {
    if (!externalEngineUrl) return null;
    try {
      return new URL(externalEngineUrl).origin;
    } catch {
      return null;
    }
  }, [externalEngineUrl]);

  useEffect(() => {
    const onFsChange = () => {
      const active = document.fullscreenElement === studioContainerRef.current;
      setIsNativeFullscreen(active);
      if (!active) {
        setCssFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (!cssFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCssFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cssFullscreen]);

  const exitStudioFullscreen = useCallback(async () => {
    setCssFullscreen(false);
    if (document.fullscreenElement === studioContainerRef.current && document.exitFullscreen) {
      try {
        await document.exitFullscreen();
      } catch {
        // Fallback already cleared
      }
    }
  }, []);

  const toggleFullscreen = async () => {
    setErrorMsg(null);
    if (isFullscreen) {
      await exitStudioFullscreen();
      return;
    }
    setCssFullscreen(true);
    const target = studioContainerRef.current;
    if (target?.requestFullscreen) {
      try {
        await target.requestFullscreen();
      } catch {
        // Keep CSS fullscreen fallback active cleanly
      }
    }
  };

  const finalizeExportHandoff = useCallback(
    async (draft: StudioExportDraft) => {
      await exitStudioFullscreen();
      onStudioExportReady(draft);
    },
    [exitStudioFullscreen, onStudioExportReady],
  );

  const handlePublishToPortal = useCallback(
    async (payload: NexusPublishPayload) => {
      setErrorMsg(null);
      setStatusMessage(null);
      setExporting(true);
      try {
        const buffer = await payload.compiledBlob.arrayBuffer();
        const processed = await processUploadedGameZip(buffer);
        const draft = buildStudioExportDraft({
          projectName: payload.project.name,
          mode: payload.project.mode === '3d' ? '3d' : '2d',
          orientation:
            payload.project.settings?.orientation === 'vertical' ? 'vertical' : 'horizontal',
          filename: payload.filename,
          zipSizeBytes: buffer.byteLength,
          processed,
          engineVersion: ENGINE_VERSION,
        });
        await finalizeExportHandoff(draft);
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'No se pudo procesar la compilación del juego hacia Playboost.',
        );
      } finally {
        setExporting(false);
      }
    },
    [finalizeExportHandoff],
  );

  // Escuchar exportaciones directas vía postMessage desde un motor externo conectado en iframe
  useEffect(() => {
    if (!externalEngineUrl) return;
    const onMessage = async (event: MessageEvent) => {
      if (externalOrigin && event.origin !== externalOrigin) return;
      const parsed = parseExternalStudioMessage(event.data);
      if (!parsed) return;

      setErrorMsg(null);
      setExporting(true);
      try {
        let processed: ProcessedZipBundle;
        let zipSizeBytes = 0;

        if (parsed.zipBlob) {
          const buf = await parsed.zipBlob.arrayBuffer();
          zipSizeBytes = buf.byteLength;
          processed = await processUploadedGameZip(buf);
        } else if (parsed.zipBytes) {
          zipSizeBytes = parsed.zipBytes.byteLength;
          processed = await processUploadedGameZip(parsed.zipBytes);
        } else if (parsed.htmlContent) {
          zipSizeBytes = new TextEncoder().encode(parsed.htmlContent).length;
          const scan = scanGameSource(parsed.htmlContent);
          processed = {
            htmlContent: parsed.htmlContent,
            filesManifest: ['index.html'],
            totalBytes: zipSizeBytes,
            sourceKind: 'html5-zip',
            madeWithNexus: true,
            suggestedTitle: parsed.projectName,
            scan,
          };
        } else {
          throw new Error('El paquete enviado desde el motor externo no contiene archivos.');
        }

        const draft = buildStudioExportDraft({
          projectName: parsed.projectName,
          mode: parsed.mode,
          orientation: parsed.orientation,
          filename: parsed.filename,
          zipSizeBytes,
          processed,
          engineVersion: 'Nexus Engine Externo',
        });
        await finalizeExportHandoff(draft);
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'No se pudo recibir la exportación del motor externo.',
        );
      } finally {
        setExporting(false);
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [externalEngineUrl, externalOrigin, finalizeExportHandoff]);

  const handleSaveExternalUrl = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmed = engineUrlDraft.trim();
    if (!trimmed) {
      setExternalEngineUrl('');
      try {
        window.localStorage.removeItem(ENGINE_URL_STORAGE_KEY);
      } catch {}
      setStatusMessage('Motor cambiado al workspace integrado en Playboost.');
      setEngineSourceOpen(false);
      return;
    }

    const normalized = normalizeExternalEngineUrl(trimmed);
    if (!normalized) {
      setErrorMsg('Introduce una URL válida (https://... o http://localhost:...).');
      return;
    }

    setExternalEngineUrl(normalized);
    setEngineUrlDraft(normalized);
    setEngineReloadNonce((n) => n + 1);
    try {
      window.localStorage.setItem(ENGINE_URL_STORAGE_KEY, normalized);
    } catch {}
    setStatusMessage(`Conectado al motor en vivo: ${normalized}`);
    setEngineSourceOpen(false);
  };

  const handleResetToIntegrated = () => {
    setExternalEngineUrl('');
    setEngineUrlDraft('');
    try {
      window.localStorage.removeItem(ENGINE_URL_STORAGE_KEY);
    } catch {}
    setStatusMessage('Usando el motor Nexus integrado.');
    setEngineSourceOpen(false);
  };

  return (
    <div className="space-y-3">
      {/* Compact Studio Context Strip */}
      <div className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#7C5CFF]/15 text-[#7C5CFF] flex items-center justify-center shrink-0">
            <Cpu className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-sm sm:text-base font-extrabold text-[#0F172A] dark:text-[#F5F7FF] truncate">
                Nexus Studio — {externalEngineUrl ? 'Motor Externo en Vivo' : ENGINE_VERSION}
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#10B981]/10 text-[#10B981] text-[11px] font-bold">
                <Layers className="w-3 h-3" />
                <span>2D PixiJS · 3D Three.js</span>
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-[#9AA3B2] truncate">
              Dentro del motor abre Exportar, selecciona Playboost y pulsa &quot;Publicar en Playboost&quot; para configurar portada, capturas y video.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {exporting && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FF5A36]/10 text-[#FF5A36] text-xs font-bold">
              <Rocket className="w-3.5 h-3.5 animate-pulse" />
              <span>Preparando exportación...</span>
            </span>
          )}
          <button
            type="button"
            onClick={() => setEngineSourceOpen((o) => !o)}
            aria-expanded={engineSourceOpen}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap ${
              externalEngineUrl
                ? 'border-[#00C2FF] bg-[#00C2FF]/10 text-[#0284C7] dark:text-[#22D3EE]'
                : 'border-[#E6ECF5] dark:border-white/15 text-[#0F172A] dark:text-[#F5F7FF] hover:border-[#7C5CFF]'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>{externalEngineUrl ? 'Motor en vivo activo' : 'Conectar motor'}</span>
          </button>
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={isFullscreen ? 'Salir de pantalla completa del motor' : 'Pantalla completa del motor'}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E6ECF5] dark:border-white/15 text-xs font-bold text-[#0F172A] dark:text-[#F5F7FF] hover:border-[#FF5A36] transition-colors whitespace-nowrap"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span>{isFullscreen ? 'Salir' : 'Pantalla completa'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'dev-console' })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E6ECF5] dark:border-white/15 text-xs font-bold text-[#0F172A] dark:text-[#F5F7FF] hover:border-[#FF5A36] transition-colors whitespace-nowrap"
          >
            <span>Panel Developer</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Engine live source / sync settings drawer */}
      {engineSourceOpen && (
        <div className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-4 space-y-3 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="text-sm font-extrabold text-[#0F172A] dark:text-[#F5F7FF] flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-[#7C5CFF]" />
                <span>Origen del motor Nexus</span>
              </h2>
              <p className="text-xs text-slate-600 dark:text-[#9AA3B2]">
                Conecta la URL donde alojas tu motor actualizado para ver cambios al instante vía <span className="font-mono">postMessage</span>, o usa el motor integrado en la plataforma.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEngineSourceOpen(false)}
              aria-label="Cerrar panel de conexión del motor"
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSaveExternalUrl} className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              value={engineUrlDraft}
              onChange={(e) => setEngineUrlDraft(e.target.value)}
              placeholder="https://tu-motor-nexus.vercel.app o http://localhost:5173"
              aria-label="URL del motor Nexus externo"
              className="flex-1 rounded-xl bg-[#F6F8FC] dark:bg-[#0A0A12] border border-[#E6ECF5] dark:border-white/10 px-3 py-2 text-xs text-[#0F172A] dark:text-[#F5F7FF]"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="px-4 py-2 rounded-xl playboost-cta-gradient text-white text-xs font-bold whitespace-nowrap"
              >
                Conectar URL
              </button>
              {externalEngineUrl && (
                <>
                  <button
                    type="button"
                    onClick={() => setEngineReloadNonce((n) => n + 1)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[#E6ECF5] dark:border-white/15 text-xs font-bold text-[#0F172A] dark:text-[#F5F7FF]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Recargar</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetToIntegrated}
                    className="px-3 py-2 rounded-xl border border-[#E6ECF5] dark:border-white/15 text-xs font-bold text-slate-600 dark:text-[#9AA3B2] hover:text-[#FF5A36]"
                  >
                    Usar integrado
                  </button>
                </>
              )}
            </div>
          </form>
        </div>
      )}

      {statusMessage && (
        <div className="rounded-xl bg-[#00C2FF]/10 border border-[#00C2FF]/40 px-4 py-2.5 flex items-center gap-2 text-xs font-semibold text-[#0F172A] dark:text-[#F5F7FF]">
          <CheckCircle2 className="w-4 h-4 text-[#00C2FF] shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl bg-[#F43F5E]/10 border border-[#F43F5E]/40 px-4 py-2.5 text-xs font-semibold text-[#F43F5E]">
          {errorMsg}
        </div>
      )}

      {/* Embedded Nexus Engine Workspace (Integrated or Live External URL) with Fullscreen Support */}
      <div
        ref={studioContainerRef}
        data-testid="nexus-studio-container"
        data-fullscreen={isFullscreen ? 'true' : 'false'}
        className={`nexus-studio-root bg-[#090d16] text-slate-100 overflow-hidden ${
          isFullscreen
            ? 'fixed inset-0 z-[9999] w-screen h-screen rounded-none border-0'
            : 'relative rounded-2xl border border-[#E6ECF5] dark:border-white/15 shadow-xl min-h-[720px] h-[calc(100vh-12rem)]'
        }`}
      >
        {isFullscreen && (
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label="Salir de pantalla completa"
            className="absolute bottom-3 right-3 z-[10000] inline-flex items-center gap-1.5 rounded-lg bg-[#161822]/90 hover:bg-[#1e2230] border border-white/15 px-3 py-1.5 text-xs font-bold text-zinc-100 shadow-lg backdrop-blur-sm"
          >
            <Minimize2 className="h-3.5 w-3.5 text-[#22D3EE]" />
            <span>Salir pantalla completa</span>
          </button>
        )}

        {externalEngineUrl ? (
          <iframe
            key={`${externalEngineUrl}-${engineReloadNonce}`}
            src={externalEngineUrl}
            title="Nexus Game Engine Externo"
            allow="fullscreen; gamepad; clipboard-read; clipboard-write"
            allowFullScreen
            className="w-full h-full border-0 bg-[#090d16] block"
          />
        ) : (
          <NexusEngineApp embedded onPublishToPortal={handlePublishToPortal} />
        )}
      </div>
    </div>
  );
}
