import { Code2, Cpu, Play, Rocket, RotateCcw, ShieldCheck, Sliders, Terminal } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { ENGINE_VERSION } from '../config/featureFlags';
import { useAuth } from '../context/AuthContext';
import { createGameDraftFromStudio } from '../services/arcadeService';
import { AppRoute, GAME_CATEGORIES, GameCategory, GameRecord, SdkEventLog } from '../types/arcade';
import { injectPortalSdkIntoHtml } from '../utils/gameRuntimeHtml';
import { scanGameSource } from '../utils/moderation';
import { generateDefaultThumbnailDataUrl, STUDIO_TEMPLATES } from '../utils/studioTemplates';

interface StudioViewProps {
  onGameCreated: (game: GameRecord) => void;
  onNavigate: (route: AppRoute) => void;
}

export function StudioView({ onGameCreated, onNavigate }: StudioViewProps) {
  const { account, signInWithGoogle, switchAccountType } = useAuth();
  const [templateId, setTemplateId] = useState(STUDIO_TEMPLATES[0].id);
  const template = useMemo(
    () => STUDIO_TEMPLATES.find((t) => t.id === templateId) || STUDIO_TEMPLATES[0],
    [templateId],
  );

  const [title, setTitle] = useState('Mi Primer Arcade');
  const [category, setCategory] = useState<GameCategory>(template.category);
  const [bgColor, setBgColor] = useState(template.defaultColors.bg);
  const [primaryColor, setPrimaryColor] = useState(template.defaultColors.primary);
  const [accentColor, setAccentColor] = useState(template.defaultColors.accent);
  const [speed, setSpeed] = useState(5);
  const [editorMode, setEditorMode] = useState<'visual' | 'code'>('visual');
  const [customCode, setCustomCode] = useState<string>('');
  const [codeDirty, setCodeDirty] = useState(false);
  const [previewNonce, setPreviewNonce] = useState(0);
  const [sdkEvents, setSdkEvents] = useState<SdkEventLog[]>([]);
  const [publishing, setPublishing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const generatedCode = useMemo(
    () =>
      template.buildCode({
        title: title.trim() || 'Proyecto Nexus',
        bg: bgColor,
        primary: primaryColor,
        accent: accentColor,
        speed,
      }),
    [template, title, bgColor, primaryColor, accentColor, speed],
  );

  const activeHtml = codeDirty ? customCode : generatedCode;
  const previewSrcDoc = useMemo(
    () => injectPortalSdkIntoHtml(activeHtml, 'studio-preview'),
    [activeHtml],
  );
  const scan = useMemo(() => scanGameSource(activeHtml), [activeHtml]);

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      const data = event.data as {
        source?: string;
        type?: string;
        gameId?: string;
        payload?: Record<string, unknown>;
      };
      if (!data || data.source !== 'nexus-portal-sdk' || data.gameId !== 'studio-preview') return;
      setSdkEvents((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toLocaleTimeString(),
          type: data.type || 'portal:event',
          payload: JSON.stringify(data.payload || {}),
        },
        ...prev,
      ].slice(0, 6));
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, []);

  const handleSelectTemplate = (id: string) => {
    const found = STUDIO_TEMPLATES.find((t) => t.id === id);
    if (!found) return;
    setTemplateId(id);
    setCategory(found.category);
    setBgColor(found.defaultColors.bg);
    setPrimaryColor(found.defaultColors.primary);
    setAccentColor(found.defaultColors.accent);
    setCodeDirty(false);
    setCustomCode('');
    setPreviewNonce((n) => n + 1);
  };

  const handlePublishFromEngine = async () => {
    setErrorMsg(null);
    const cleanTitle = title.trim();
    if (cleanTitle.length < 3 || cleanTitle.length > 60) {
      setErrorMsg('El título del proyecto debe tener entre 3 y 60 caracteres.');
      return;
    }

    if (!account) {
      await signInWithGoogle();
      return;
    }

    setPublishing(true);
    try {
      if (account.role === 'player') {
        await switchAccountType('developer');
      }

      const defaultThumb = generateDefaultThumbnailDataUrl(cleanTitle, primaryColor, accentColor);
      const created = await createGameDraftFromStudio(account, {
        title: cleanTitle,
        shortDescription: template.description.slice(0, 140),
        description: `${template.description} Creado y compilado en HTML5 con ${ENGINE_VERSION}.`,
        category,
        tags: ['nexus-studio', category.toLowerCase()],
        controls: template.controls,
        orientation: 'landscape',
        ageRating: 'all',
        languages: ['Español'],
        thumbnailUrl: defaultThumb,
        screenshots: [],
        version: '1.0.0',
        changelog: 'Exportación inicial desde Nexus Studio.',
        htmlContent: activeHtml,
        scanStatus: scan.scanStatus,
        status: 'draft',
      });

      onGameCreated(created);
      onNavigate({ page: 'dev-console', tab: 'edit', editGameId: created.id });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo exportar el borrador.');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#22D3EE]">
            <Cpu className="w-4 h-4" />
            <span>{ENGINE_VERSION} · Motor Web integrado</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-[#F5F7FF]">
            Nexus Studio — Motor de Creación
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#9AA3B2]">
            Diseña, prueba en vivo con el SDK NexusPortal y publica directamente hacia el Panel Developer.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setPreviewNonce((n) => n + 1)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 text-xs font-semibold text-slate-800 dark:text-[#F5F7FF] hover:border-[#22D3EE]"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reiniciar vista</span>
          </button>
          <button
            type="button"
            disabled={publishing}
            onClick={() => void handlePublishFromEngine()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7C5CFF] text-white text-xs font-semibold hover:bg-[#6A48EE] disabled:opacity-60 transition-colors"
          >
            <Rocket className="w-4 h-4" />
            <span>{publishing ? 'Exportando borrador...' : 'Publicar desde el motor'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-[#FB7185]/10 border border-[#FB7185]/40 p-3 text-xs text-[#FB7185]">
          {errorMsg}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left Workbench: Templates + Visual/Code Inspector */}
        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 p-5 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-[#F5F7FF]">
              Configuración del proyecto
            </h2>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0A0A12] border border-slate-200 dark:border-white/10">
              <button
                type="button"
                onClick={() => setEditorMode('visual')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold ${
                  editorMode === 'visual'
                    ? 'bg-[#7C5CFF] text-white'
                    : 'text-slate-600 dark:text-[#9AA3B2]'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Visual</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!codeDirty) setCustomCode(generatedCode);
                  setEditorMode('code');
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold ${
                  editorMode === 'code'
                    ? 'bg-[#7C5CFF] text-white'
                    : 'text-slate-600 dark:text-[#9AA3B2]'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>Código HTML5</span>
              </button>
            </div>
          </div>

          {editorMode === 'visual' ? (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-600 dark:text-[#9AA3B2]">
                  Plantilla de motor
                </label>
                <div className="grid gap-2">
                  {STUDIO_TEMPLATES.map((tpl) => {
                    const active = tpl.id === templateId;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleSelectTemplate(tpl.id)}
                        className={`p-3 rounded-xl border text-left transition-colors ${
                          active
                            ? 'border-[#7C5CFF] bg-[#7C5CFF]/10'
                            : 'border-slate-200 dark:border-white/10 hover:border-[#7C5CFF]/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-slate-900 dark:text-[#F5F7FF]">
                            {tpl.name}
                          </span>
                          <span className="text-[11px] font-semibold text-[#22D3EE]">
                            {tpl.category}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-[#9AA3B2] mt-0.5">
                          {tpl.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="studio-title" className="text-xs font-medium text-slate-600 dark:text-[#9AA3B2]">
                    Título del juego
                  </label>
                  <input
                    id="studio-title"
                    type="text"
                    maxLength={60}
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      setCodeDirty(false);
                    }}
                    className="w-full rounded-xl bg-slate-50 dark:bg-[#0A0A12] border border-slate-200 dark:border-white/10 px-3 py-2 text-sm text-slate-900 dark:text-[#F5F7FF]"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="studio-cat" className="text-xs font-medium text-slate-600 dark:text-[#9AA3B2]">
                    Categoría
                  </label>
                  <select
                    id="studio-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as GameCategory)}
                    className="w-full rounded-xl bg-slate-50 dark:bg-[#0A0A12] border border-slate-200 dark:border-white/10 px-3 py-2 text-sm text-slate-900 dark:text-[#F5F7FF]"
                  >
                    {GAME_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label htmlFor="studio-bg" className="text-xs font-medium text-slate-600 dark:text-[#9AA3B2]">
                    Fondo
                  </label>
                  <input
                    id="studio-bg"
                    type="color"
                    value={bgColor}
                    onChange={(e) => {
                      setBgColor(e.target.value);
                      setCodeDirty(false);
                    }}
                    className="w-full h-9 rounded-lg cursor-pointer bg-transparent border border-slate-200 dark:border-white/10"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="studio-primary" className="text-xs font-medium text-slate-600 dark:text-[#9AA3B2]">
                    Primario
                  </label>
                  <input
                    id="studio-primary"
                    type="color"
                    value={primaryColor}
                    onChange={(e) => {
                      setPrimaryColor(e.target.value);
                      setCodeDirty(false);
                    }}
                    className="w-full h-9 rounded-lg cursor-pointer bg-transparent border border-slate-200 dark:border-white/10"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="studio-accent" className="text-xs font-medium text-slate-600 dark:text-[#9AA3B2]">
                    Acento
                  </label>
                  <input
                    id="studio-accent"
                    type="color"
                    value={accentColor}
                    onChange={(e) => {
                      setAccentColor(e.target.value);
                      setCodeDirty(false);
                    }}
                    className="w-full h-9 rounded-lg cursor-pointer bg-transparent border border-slate-200 dark:border-white/10"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="studio-speed" className="font-medium text-slate-600 dark:text-[#9AA3B2]">
                    Velocidad física base
                  </label>
                  <span className="font-mono-tabular font-semibold text-[#22D3EE]">{speed}x</span>
                </div>
                <input
                  id="studio-speed"
                  type="range"
                  min={2}
                  max={9}
                  step={0.5}
                  value={speed}
                  onChange={(e) => {
                    setSpeed(Number(e.target.value));
                    setCodeDirty(false);
                  }}
                  className="w-full accent-[#7C5CFF]"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-[#9AA3B2]">
                  Edita HTML5/JS completo con SDK <code className="text-[#22D3EE]">window.NexusPortal</code>
                </span>
                {codeDirty && (
                  <button
                    type="button"
                    onClick={() => {
                      setCodeDirty(false);
                      setCustomCode('');
                    }}
                    className="text-[#FB7185] font-semibold hover:underline"
                  >
                    Restablecer plantilla
                  </button>
                )}
              </div>
              <textarea
                aria-label="Código HTML5 del juego"
                rows={16}
                value={activeHtml}
                onChange={(e) => {
                  setCodeDirty(true);
                  setCustomCode(e.target.value);
                }}
                className="w-full rounded-xl bg-slate-950 text-[#F5F7FF] border border-white/10 p-3 text-xs font-mono-tabular leading-relaxed focus:outline-none focus:border-[#7C5CFF]"
              />
            </div>
          )}

          {/* Static Security Scan Status */}
          <div className="pt-3 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <ShieldCheck className={`w-4 h-4 ${scan.passed ? 'text-[#A3E635]' : 'text-[#FB7185]'}`} />
              <span className={scan.passed ? 'text-[#A3E635]' : 'text-[#FB7185]'}>
                {scan.passed
                  ? 'Escaneo estático limpio (listo para exportar)'
                  : `Alerta estática: ${scan.findings[0]}`}
              </span>
            </span>
            <span className="font-mono-tabular text-slate-400 dark:text-[#9AA3B2]">
              {(new TextEncoder().encode(activeHtml).length / 1024).toFixed(1)} KB
            </span>
          </div>
        </section>

        {/* Right Workbench: Live Sandboxed Execution */}
        <section className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl overflow-hidden bg-[#0A0A12] border border-slate-200 dark:border-white/10">
            <div className="px-4 py-2.5 bg-[#12121C] border-b border-white/10 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-2 font-semibold text-[#F5F7FF]">
                <Play className="w-3.5 h-3.5 text-[#A3E635] fill-current" />
                <span>Vista previa en vivo ({title || 'Proyecto'})</span>
              </span>
              <span className="font-mono-tabular text-[#9AA3B2]">
                sandbox="allow-scripts allow-pointer-lock"
              </span>
            </div>

            <div className="relative w-full h-[460px] bg-[#0A0A12]">
              <iframe
                key={`${templateId}-${previewNonce}-${codeDirty ? 'c' : `${bgColor}-${primaryColor}-${accentColor}-${speed}`}`}
                title="Vista previa Nexus Studio"
                srcDoc={previewSrcDoc}
                sandbox="allow-scripts allow-pointer-lock"
                allow="fullscreen"
                className="w-full h-full border-0 block"
              />
            </div>
          </div>

          {/* Live SDK Bridge Monitor */}
          <div className="rounded-2xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-[#F5F7FF]">
                <Terminal className="w-3.5 h-3.5 text-[#22D3EE]" />
                <span>Monitor del SDK NexusPortal</span>
              </span>
              <span className="text-slate-400 dark:text-[#9AA3B2]">
                Al pulsar &quot;Publicar desde el motor&quot; pasarás a completar portada, carrusel y tráiler.
              </span>
            </div>

            {sdkEvents.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-[#9AA3B2] font-mono-tabular">
                Esperando eventos postMessage del juego...
              </p>
            ) : (
              <div className="space-y-1 max-h-28 overflow-y-auto font-mono-tabular text-[11px]">
                {sdkEvents.map((ev) => (
                  <div key={ev.id} className="flex items-center gap-2 text-slate-600 dark:text-[#9AA3B2]">
                    <span className="text-[#22D3EE]">{ev.timestamp}</span>
                    <span className="font-semibold text-slate-900 dark:text-[#F5F7FF]">{ev.type}</span>
                    <span className="truncate">{ev.payload}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
