import {
  BarChart3,
  CheckCircle2,
  Code2,
  Cpu,
  DollarSign,
  Edit3,
  Eye,
  FileArchive,
  Film,
  FolderGit2,
  ImagePlus,
  Images,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FEATURE_FLAGS, REVENUE_SHARE } from '../config/featureFlags';
import { useAuth } from '../context/AuthContext';
import {
  createGameDraftFromStudio,
  fetchDeveloperGames,
  fetchGameBundle,
  fetchGameVersions,
  updateDeveloperGame,
} from '../services/arcadeService';
import {
  AppRoute,
  GAME_CATEGORIES,
  GameAgeRating,
  GameCategory,
  GameOrientation,
  GameRecord,
  GameVersionRecord,
} from '../types/arcade';
import { formatCompactNumber, getAverageRating } from '../utils/catalog';
import {
  detectVendorRepairNeeds,
  prepareSandboxedGameHtml,
} from '../utils/gameRuntimeHtml';
import {
  extractYouTubeEmbedUrl,
  isDirectVideoUrl,
  processImageUpload16x9,
  processTrailerFile,
} from '../utils/mediaProcessor';
import {
  MAX_COMPILED_HTML_STORAGE_BYTES,
  MAX_ZIP_BYTES,
  scanGameSource,
  validateGameSubmission,
} from '../utils/moderation';
import type { StudioExportDraft } from '../utils/studioBridge';
import { processUploadedGameZip } from '../utils/zipBundleProcessor';

interface DeveloperConsoleViewProps {
  initialTab?: 'dashboard' | 'new' | 'edit' | 'analytics' | 'earnings';
  initialEditGameId?: string;
  studioDraft?: StudioExportDraft | null;
  onConsumeStudioDraft?: () => void;
  onGameCreated: (game: GameRecord) => void;
  onGameUpdated?: () => void;
  onNavigate: (route: AppRoute) => void;
}

export function DeveloperConsoleView({
  initialTab = 'dashboard',
  initialEditGameId,
  studioDraft,
  onConsumeStudioDraft,
  onGameCreated,
  onGameUpdated,
  onNavigate,
}: DeveloperConsoleViewProps) {
  const { account, signInWithGoogle, switchAccountType } = useAuth();
  const [tab, setTab] = useState<'dashboard' | 'editor' | 'analytics' | 'earnings'>(
    initialTab === 'new' || initialTab === 'edit'
      ? 'editor'
      : initialTab === 'analytics'
      ? 'analytics'
      : initialTab === 'earnings'
      ? 'earnings'
      : 'dashboard',
  );
  const [myGames, setMyGames] = useState<GameRecord[]>([]);
  const [loadingGames, setLoadingGames] = useState(false);

  // Editing target
  const [editingGameId, setEditingGameId] = useState<string | null>(initialEditGameId || null);
  const [versions, setVersions] = useState<GameVersionRecord[]>([]);

  // Form fields
  const [title, setTitle] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<GameCategory>('Arcade');
  const [tagsRaw, setTagsRaw] = useState('html5, arcade');
  const [controls, setControls] = useState('WASD o Flechas para mover · Clic para interactuar');
  const [orientation, setOrientation] = useState<GameOrientation>('landscape');
  const [ageRating, setAgeRating] = useState<GameAgeRating>('all');
  const [languagesRaw, setLanguagesRaw] = useState('Español, Inglés');
  const [version, setVersion] = useState('1.0.0');
  const [changelog, setChangelog] = useState('Lanzamiento inicial');

  // Media fields
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [screenshots, setScreenshots] = useState<string[]>([]);
  const [trailerUrl, setTrailerUrl] = useState('');
  const [mediaBusy, setMediaBusy] = useState(false);

  // Real ZIP / HTML5 bundle state (NO dummy fallback!)
  const [zipFileName, setZipFileName] = useState('');
  const [zipSizeBytes, setZipSizeBytes] = useState<number | undefined>(undefined);
  const [zipBusy, setZipBusy] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [htmlBundle, setHtmlBundle] = useState('');
  const [zipManifest, setZipManifest] = useState<string[]>([]);
  const [madeWithNexus, setMadeWithNexus] = useState(false);
  const [showBundlePreview, setShowBundlePreview] = useState(false);
  const [previewFullscreen, setPreviewFullscreen] = useState(false);
  const [loadingExistingBundle, setLoadingExistingBundle] = useState(false);
  const [previewVendors, setPreviewVendors] = useState<{ pixi?: string; three?: string }>({});
  const autoLoadedEditIdRef = useRef<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [scanWarnings, setScanWarnings] = useState<string[]>([]);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [studioImportNotice, setStudioImportNotice] = useState<string | null>(null);
  const consumedDraftIdRef = useRef<string | null>(null);

  const repairNeeds = useMemo(
    () =>
      htmlBundle
        ? detectVendorRepairNeeds(htmlBundle)
        : { needsPixi: false, needsThree: false, needsRuntimeFix: false },
    [htmlBundle],
  );
  const waitingPreviewVendors =
    (repairNeeds.needsPixi && !previewVendors.pixi) ||
    (repairNeeds.needsThree && !previewVendors.three);

  useEffect(() => {
    let active = true;
    if (!showBundlePreview) return;
    if (!repairNeeds.needsPixi && !repairNeeds.needsThree) return;
    const loadVendors = async () => {
      const next: { pixi?: string; three?: string } = {};
      if (repairNeeds.needsPixi) {
        try {
          const r = await fetch('/vendor/pixi.min.js');
          if (r.ok) next.pixi = await r.text();
        } catch {}
      }
      if (repairNeeds.needsThree) {
        try {
          const r = await fetch('/vendor/three.min.js');
          if (r.ok) next.three = await r.text();
        } catch {}
      }
      if (active) setPreviewVendors(next);
    };
    void loadVendors();
    return () => {
      active = false;
    };
  }, [showBundlePreview, repairNeeds.needsPixi, repairNeeds.needsThree]);

  const loadDeveloperData = async (uid: string) => {
    setLoadingGames(true);
    try {
      const list = await fetchDeveloperGames(uid);
      setMyGames(list);
      return list;
    } finally {
      setLoadingGames(false);
    }
  };

  useEffect(() => {
    if (!account) return;
    void loadDeveloperData(account.uid);
  }, [account]);

  const populateEditorForGame = async (game: GameRecord) => {
    setEditingGameId(game.id);
    setTitle(game.title);
    setShortDescription(game.shortDescription || '');
    setDescription(game.description);
    setCategory(game.category);
    setTagsRaw(game.tags.join(', '));
    setControls(game.controls || '');
    setOrientation(game.orientation || 'landscape');
    setAgeRating(game.ageRating || 'all');
    setLanguagesRaw((game.languages || ['Español']).join(', '));
    setVersion(game.version);
    setChangelog('');
    setThumbnailUrl(game.thumbnailUrl);
    setScreenshots(game.screenshots || []);
    setTrailerUrl(game.trailerUrl || '');
    setZipManifest(game.zipManifest || []);
    setMadeWithNexus(Boolean(game.madeWithNexus));
    setScanWarnings(game.scanFindings || []);
    setZipFileName('');
    setZipSizeBytes(undefined);
    setFormErrors([]);
    setSubmitSuccess(null);
    setTab('editor');
    setLoadingExistingBundle(true);

    try {
      const [bundle, vers] = await Promise.all([
        fetchGameBundle(game.id),
        fetchGameVersions(game.id, account?.isAdmin ? undefined : account?.uid),
      ]);
      if (bundle) setHtmlBundle(bundle);
      setVersions(vers);
    } finally {
      setLoadingExistingBundle(false);
    }
  };

  useEffect(() => {
    if (!initialEditGameId || myGames.length === 0) return;
    if (autoLoadedEditIdRef.current === initialEditGameId) return;
    const found = myGames.find((g) => g.id === initialEditGameId);
    if (found) {
      autoLoadedEditIdRef.current = initialEditGameId;
      void populateEditorForGame(found);
    }
  }, [initialEditGameId, myGames]);

  useEffect(() => {
    if (!studioDraft || consumedDraftIdRef.current === studioDraft.id) return;
    consumedDraftIdRef.current = studioDraft.id;
    setEditingGameId(null);
    setVersions([]);
    setTitle(studioDraft.title);
    setShortDescription(studioDraft.shortDescription);
    setDescription(studioDraft.description);
    setCategory(studioDraft.category);
    setTagsRaw(studioDraft.tags.join(', '));
    setControls(studioDraft.controls);
    setOrientation(studioDraft.orientation);
    setAgeRating('all');
    setLanguagesRaw('Español');
    setVersion(studioDraft.version);
    setChangelog(studioDraft.changelog);
    setThumbnailUrl('');
    setScreenshots([]);
    setTrailerUrl('');
    setZipFileName(studioDraft.zipFileName);
    setZipSizeBytes(studioDraft.zipSizeBytes);
    setHtmlBundle(studioDraft.htmlBundle);
    setZipManifest(studioDraft.zipManifest);
    setMadeWithNexus(studioDraft.madeWithNexus);
    setShowBundlePreview(false);
    setFormErrors([]);
    setScanWarnings(studioDraft.scanWarnings);
    setSubmitSuccess(null);
    setStudioImportNotice(
      `Proyecto "${studioDraft.title}" exportado desde ${studioDraft.engineVersion}. Configura portada 16:9, capturas del carrusel, video tráiler y publica cuando quieras.`,
    );
    setTab('editor');
    onConsumeStudioDraft?.();
  }, [studioDraft, onConsumeStudioDraft]);

  const resetFormForNew = () => {
    setEditingGameId(null);
    setVersions([]);
    setTitle('');
    setShortDescription('');
    setDescription('');
    setCategory('Arcade');
    setTagsRaw('html5, playboost');
    setControls('WASD o Flechas · Ratón');
    setOrientation('landscape');
    setAgeRating('all');
    setLanguagesRaw('Español');
    setVersion('1.0.0');
    setChangelog('Versión inicial');
    setThumbnailUrl('');
    setScreenshots([]);
    setTrailerUrl('');
    setZipFileName('');
    setZipSizeBytes(undefined);
    setHtmlBundle('');
    setZipManifest([]);
    setMadeWithNexus(false);
    setShowBundlePreview(false);
    setFormErrors([]);
    setScanWarnings([]);
    setSubmitSuccess(null);
    setTab('editor');
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormErrors([]);
    setMediaBusy(true);
    try {
      const dataUrl = await processImageUpload16x9(file);
      setThumbnailUrl(dataUrl);
    } catch (err) {
      setFormErrors([err instanceof Error ? err.message : 'Error procesando portada.']);
    } finally {
      setMediaBusy(false);
    }
  };

  const handleScreenshotsUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setFormErrors([]);
    setMediaBusy(true);
    try {
      const remaining = 5 - screenshots.length;
      const slice = files.slice(0, Math.max(0, remaining));
      const processed: string[] = [];
      for (const f of slice) {
        processed.push(await processImageUpload16x9(f));
      }
      setScreenshots((prev) => [...prev, ...processed].slice(0, 5));
    } catch (err) {
      setFormErrors([err instanceof Error ? err.message : 'Error procesando captura de carrusel.']);
    } finally {
      setMediaBusy(false);
    }
  };

  const handleTrailerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormErrors([]);
    setMediaBusy(true);
    try {
      const videoUrl = await processTrailerFile(file);
      setTrailerUrl(videoUrl);
    } catch (err) {
      setFormErrors([err instanceof Error ? err.message : 'Error procesando video tráiler.']);
    } finally {
      setMediaBusy(false);
    }
  };

  const ingestUploadedFile = async (file: File) => {
    setFormErrors([]);
    setScanWarnings([]);
    if (file.size > MAX_ZIP_BYTES) {
      setFormErrors(['El paquete ZIP/HTML5 supera el máximo de 100 MB.']);
      return;
    }

    setZipBusy(true);
    setZipFileName(file.name);
    setZipSizeBytes(file.size);

    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.zip')) {
        const processed = await processUploadedGameZip(file);
        setHtmlBundle(processed.htmlContent);
        setZipManifest(processed.filesManifest);
        setMadeWithNexus(processed.madeWithNexus);
        setScanWarnings(processed.scan.findings);
        if (!title.trim() && processed.suggestedTitle) {
          setTitle(processed.suggestedTitle.slice(0, 60));
        }
        if (processed.totalBytes > MAX_COMPILED_HTML_STORAGE_BYTES) {
          const sizeMb = (processed.totalBytes / (1024 * 1024)).toFixed(1);
          const maxMb = (MAX_COMPILED_HTML_STORAGE_BYTES / (1024 * 1024)).toFixed(1);
          setFormErrors([
            `El paquete HTML5 resultante pesa ${sizeMb} MB y supera el máximo almacenable de ${maxMb} MB. Comprime modelos GLB/FBX o texturas antes de enviar.`,
          ]);
        }
      } else if (lower.endsWith('.html') || lower.endsWith('.htm') || file.type === 'text/html') {
        const text = await file.text();
        if (text.trim().length < 20) {
          throw new Error('El archivo HTML está vacío o incompleto.');
        }
        const scan = scanGameSource(text);
        setHtmlBundle(text);
        setZipManifest([file.name]);
        setMadeWithNexus(/NexusPortal|nexus-runtime/i.test(text));
        setScanWarnings(scan.findings);
      } else {
        throw new Error('Formato no compatible. Sube un archivo .zip (HTML5 o .nexus.zip) o un .html único.');
      }
    } catch (err) {
      setZipFileName('');
      setZipSizeBytes(undefined);
      setHtmlBundle('');
      setZipManifest([]);
      setFormErrors([
        err instanceof Error
          ? err.message
          : 'No se pudo procesar el archivo ZIP del juego.',
      ]);
    } finally {
      setZipBusy(false);
    }
  };

  const handleBundleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await ingestUploadedFile(file);
  };

  const handleDropZip = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await ingestUploadedFile(file);
  };

  const handleSaveOrSubmit = async (targetStatus: 'draft' | 'pending_review' | 'published') => {
    setFormErrors([]);
    setSubmitSuccess(null);

    let activeAccount = account;
    if (!activeAccount) {
      activeAccount = await signInWithGoogle();
      if (!activeAccount) return;
    }

    if (!htmlBundle || htmlBundle.trim().length < 20) {
      setFormErrors([
        'Sube un paquete .zip (HTML5 o proyecto .nexus.zip) o compila un juego en Nexus Studio antes de continuar.',
      ]);
      return;
    }

    const check = validateGameSubmission({
      title,
      description,
      category,
      version,
      thumbnailUrl,
      zipSizeBytes,
      sourceCode: htmlBundle,
    });

    if (!check.valid) {
      setFormErrors(check.errors);
      return;
    }

    const findingsToSave = scanWarnings.length > 0 ? scanWarnings : check.scan.findings;
    const finalScanStatus = findingsToSave.length > 0 ? 'flagged' : 'passed';

    setSubmitting(true);
    try {
      if (activeAccount.role === 'player') {
        await switchAccountType('developer');
      }

      const cleanTags = tagsRaw.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 6);
      const cleanLangs = languagesRaw.split(',').map((l) => l.trim()).filter(Boolean).slice(0, 8);
      const safeStatus = targetStatus === 'published' && !activeAccount.isAdmin ? 'pending_review' : targetStatus;

      if (editingGameId) {
        await updateDeveloperGame(activeAccount, editingGameId, {
          title,
          shortDescription,
          description,
          category,
          tags: cleanTags,
          controls,
          orientation,
          ageRating,
          languages: cleanLangs,
          thumbnailUrl,
          screenshots,
          trailerUrl,
          version,
          scanStatus: finalScanStatus,
          status: safeStatus,
          newHtmlBundle: htmlBundle,
          changelog,
          madeWithNexus,
          zipManifest,
          scanFindings: findingsToSave,
        });
        await loadDeveloperData(activeAccount.uid);
        onGameUpdated?.();
        setSubmitSuccess(
          safeStatus === 'published'
            ? `"${title}" publicado directamente en el catálogo público.`
            : safeStatus === 'pending_review'
            ? `"${title}" actualizado y enviado a revisión del administrador.`
            : `Borrador de "${title}" guardado correctamente.`,
        );
      } else {
        const created = await createGameDraftFromStudio(activeAccount, {
          title,
          shortDescription,
          description,
          category,
          tags: cleanTags,
          controls,
          orientation,
          ageRating,
          languages: cleanLangs,
          thumbnailUrl,
          screenshots,
          trailerUrl,
          version,
          changelog,
          htmlContent: htmlBundle,
          scanStatus: finalScanStatus,
          status: safeStatus,
          madeWithNexus,
          zipManifest,
          scanFindings: findingsToSave,
        });
        setEditingGameId(created.id);
        setMyGames((prev) => [created, ...prev]);
        onGameCreated(created);
        setSubmitSuccess(
          safeStatus === 'published'
            ? `"${created.title}" publicado directamente en el catálogo público.`
            : safeStatus === 'pending_review'
            ? `"${created.title}" creado con tu paquete real y enviado a revisión.`
            : `Borrador "${created.title}" guardado con tu paquete real.`,
        );
      }
    } catch (err) {
      setFormErrors([err instanceof Error ? err.message : 'Error guardando el juego.']);
    } finally {
      setSubmitting(false);
    }
  };

  const totalPlays = myGames.reduce((sum, g) => sum + g.playsCount, 0);
  const totalLikes = myGames.reduce((sum, g) => sum + g.likesCount, 0);
  const directTrailer = trailerUrl && isDirectVideoUrl(trailerUrl) ? trailerUrl : null;
  const ytTrailer = trailerUrl && !directTrailer ? extractYouTubeEmbedUrl(trailerUrl) : null;
  const bundleBytes = htmlBundle ? new TextEncoder().encode(htmlBundle).length : 0;
  const bundleSizeLabel =
    bundleBytes >= 1024 * 1024
      ? `${(bundleBytes / (1024 * 1024)).toFixed(2)} MB`
      : `${(bundleBytes / 1024).toFixed(1)} KB`;

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
            Panel Developer
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#9AA3B2]">
            Sube builds reales en .zip (HTML5 o .nexus.zip), portada 16:9, carrusel de capturas y tráiler.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Secciones del panel developer"
          className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 w-fit overflow-x-auto max-w-full"
        >
          <button
            role="tab"
            type="button"
            aria-selected={tab === 'dashboard'}
            onClick={() => setTab('dashboard')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
              tab === 'dashboard' ? 'playboost-cta-gradient text-white' : 'text-slate-600 dark:text-[#9AA3B2]'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Mis juegos</span>
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={tab === 'editor'}
            onClick={() => setTab('editor')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
              tab === 'editor' ? 'playboost-cta-gradient text-white' : 'text-slate-600 dark:text-[#9AA3B2]'
            }`}
          >
            <UploadCloud className="w-3.5 h-3.5" />
            <span>{editingGameId ? 'Editar juego' : 'Subir juego'}</span>
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={tab === 'analytics'}
            onClick={() => setTab('analytics')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
              tab === 'analytics' ? 'playboost-cta-gradient text-white' : 'text-slate-600 dark:text-[#9AA3B2]'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Analíticas</span>
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={tab === 'earnings'}
            onClick={() => setTab('earnings')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
              tab === 'earnings' ? 'playboost-cta-gradient text-white' : 'text-slate-600 dark:text-[#9AA3B2]'
            }`}
          >
            <DollarSign className="w-3.5 h-3.5" />
            <span>Ganancias</span>
          </button>
        </div>
      </div>

      {!account && (
        <div className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
              Conecta tu cuenta de Google para gestionar tus lanzamientos
            </h2>
            <p className="text-xs text-slate-600 dark:text-[#9AA3B2]">
              Publica desde Nexus Studio 1.2 o sube paquetes .zip HTML5 reales con portada, carrusel y tráiler.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="px-4 py-2.5 rounded-xl playboost-cta-gradient text-white text-xs font-bold whitespace-nowrap shrink-0"
          >
            Acceder con Google
          </button>
        </div>
      )}

      {/* TAB 1: DASHBOARD */}
      {tab === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-5">
              <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">Tus juegos</p>
              <p className="text-2xl font-extrabold text-[#0F172A] dark:text-[#F5F7FF] font-mono-tabular mt-1">
                {myGames.length}
              </p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-5">
              <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">Partidas reales</p>
              <p className="text-2xl font-extrabold text-[#00C2FF] font-mono-tabular mt-1">
                {formatCompactNumber(totalPlays)}
              </p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-5">
              <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">Likes recibidos</p>
              <p className="text-2xl font-extrabold text-[#F43F5E] font-mono-tabular mt-1">
                {formatCompactNumber(totalLikes)}
              </p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-5">
              <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">Publicados</p>
              <p className="text-2xl font-extrabold text-[#10B981] font-mono-tabular mt-1">
                {myGames.filter((g) => g.status === 'published').length}
              </p>
            </div>
          </div>

          <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
                Tus proyectos y envíos
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'studio' })}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E6ECF5] dark:border-white/15 text-xs font-bold text-[#0F172A] dark:text-[#F5F7FF] hover:border-[#7C5CFF]"
                >
                  <Code2 className="w-4 h-4 text-[#7C5CFF]" />
                  <span>Crear en Nexus Studio</span>
                </button>
                <button
                  type="button"
                  onClick={resetFormForNew}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl playboost-cta-gradient text-white text-xs font-bold"
                >
                  <Plus className="w-4 h-4" />
                  <span>Subir juego</span>
                </button>
              </div>
            </div>

            {loadingGames ? (
              <div className="h-36 rounded-xl bg-slate-100 dark:bg-[#0A0A12] nexus-shimmer" />
            ) : myGames.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-sm text-slate-500 dark:text-[#9AA3B2]">
                  Todavía no tienes juegos registrados. Crea uno en Nexus Studio o sube un paquete .zip HTML5.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E6ECF5] dark:divide-white/5">
                {myGames.map((g) => (
                  <div key={g.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={g.thumbnailUrl}
                        alt={g.title}
                        className="w-24 aspect-16/9 rounded-lg object-cover bg-slate-900 shrink-0"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-[#0F172A] dark:text-[#F5F7FF] truncate">
                            {g.title}
                          </p>
                          {g.madeWithNexus && (
                            <span className="px-1.5 py-0.5 rounded-md bg-[#7C5CFF]/15 text-[#7C5CFF] text-[10px] font-bold">
                              Nexus
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">
                          {g.category} · v{g.version} ·{' '}
                          <span
                            className={
                              g.status === 'published'
                                ? 'text-[#10B981] font-bold'
                                : g.status === 'rejected'
                                ? 'text-[#F43F5E] font-bold'
                                : g.status === 'pending_review'
                                ? 'text-[#00C2FF] font-bold'
                                : 'text-amber-500 font-bold'
                            }
                          >
                            {g.status === 'published'
                              ? 'Publicado'
                              : g.status === 'rejected'
                              ? 'Rechazado'
                              : g.status === 'pending_review'
                              ? 'En revisión'
                              : 'Borrador'}
                          </span>
                        </p>
                        {g.rejectionReason && (
                          <p className="text-xs text-[#F43F5E]">Motivo: {g.rejectionReason}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void populateEditorForGame(g)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E6ECF5] dark:border-white/15 text-xs font-bold hover:border-[#FF5A36]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Editar / Media</span>
                      </button>
                      {g.status === 'published' && (
                        <button
                          type="button"
                          onClick={() => onNavigate({ page: 'game', gameId: g.id })}
                          className="px-3 py-1.5 rounded-lg playboost-cta-gradient text-white text-xs font-bold"
                        >
                          Abrir
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: UPLOAD REAL ZIP / EDIT + COVER + CAROUSEL + TRAILER */}
      {tab === 'editor' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
                  {editingGameId ? `Editando juego (${title || editingGameId})` : 'Subir nuevo juego real'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">
                  Sube tu build .zip (con index.html o project.json de Nexus Engine), portada 16:9, hasta 5 capturas y tráiler.
                </p>
              </div>
              {editingGameId && (
                <button
                  type="button"
                  onClick={resetFormForNew}
                  className="text-xs font-bold text-[#FF5A36] hover:underline"
                >
                  Crear otro nuevo
                </button>
              )}
            </div>

            {studioImportNotice && (
              <div className="rounded-xl bg-[#7C5CFF]/10 border border-[#7C5CFF]/35 px-4 py-3 flex items-center gap-2.5 text-xs font-semibold text-[#0F172A] dark:text-[#F5F7FF]">
                <Cpu className="w-4 h-4 text-[#7C5CFF] shrink-0" />
                <span>{studioImportNotice}</span>
              </div>
            )}

            {/* REAL ZIP / HTML5 BUILD DROPZONE */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => void handleDropZip(e)}
              className={`rounded-2xl border-2 border-dashed p-5 space-y-3 transition-colors ${
                dragActive
                  ? 'border-[#FF5A36] bg-[#FF5A36]/5'
                  : htmlBundle
                  ? 'border-[#10B981]/60 bg-[#10B981]/5'
                  : 'border-[#E6ECF5] dark:border-white/15 bg-[#F6F8FC] dark:bg-[#0A0A12]'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#FF5A36]/10 text-[#FF5A36] flex items-center justify-center shrink-0">
                    <FileArchive className="w-5 h-5" />
                  </div>
                  <div className="space-y-0.5">
                    <label htmlFor="dev-zip" className="text-sm font-extrabold text-[#0F172A] dark:text-[#F5F7FF] block cursor-pointer">
                      Paquete del juego (.zip HTML5, .nexus.zip o .html) *
                    </label>
                    <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">
                      Extrae y empaqueta todos tus JS, CSS, imágenes, sonidos y modelos 3D reales. Máximo 100 MB.
                    </p>
                  </div>
                </div>

                {htmlBundle && (
                  <button
                    type="button"
                    onClick={() => setShowBundlePreview(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/15 text-xs font-bold text-[#0F172A] dark:text-white hover:border-[#00C2FF] shrink-0"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#00C2FF]" />
                    <span>Probar build</span>
                  </button>
                )}
              </div>

              <input
                id="dev-zip"
                type="file"
                accept=".zip,.html,.htm"
                onChange={(e) => void handleBundleUpload(e)}
                className="w-full text-xs text-slate-500 dark:text-[#9AA3B2] file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#0F172A] dark:file:bg-[#7C5CFF] file:text-white cursor-pointer"
              />

              {(zipBusy || loadingExistingBundle) && (
                <p className="text-xs font-semibold text-[#00C2FF]">
                  {zipBusy
                    ? 'Extrayendo archivos del ZIP y ejecutando análisis estático...'
                    : 'Cargando paquete HTML5 compilado desde Firestore...'}
                </p>
              )}

              {!zipBusy && htmlBundle && (
                <div className="rounded-xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-3 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#10B981]">
                      <ShieldCheck className="w-4 h-4" />
                      <span>
                        Build cargado: {zipFileName || 'Compilado en almacenamiento'} ({bundleSizeLabel})
                      </span>
                    </span>
                    {madeWithNexus && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#7C5CFF]/15 text-[#7C5CFF] text-[11px] font-bold">
                        <Cpu className="w-3 h-3" />
                        <span>Compilado con Nexus Engine</span>
                      </span>
                    )}
                  </div>
                  {zipManifest.length > 0 && (
                    <div className="text-[11px] text-slate-500 dark:text-[#9AA3B2] font-mono-tabular max-h-20 overflow-y-auto">
                      Archivos ({zipManifest.length}): {zipManifest.slice(0, 12).join(', ')}
                      {zipManifest.length > 12 ? ` (+${zipManifest.length - 12} más)` : ''}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label htmlFor="dev-title" className="text-xs font-semibold text-slate-600 dark:text-[#9AA3B2]">
                  Título (3–60 caracteres) *
                </label>
                <input
                  id="dev-title"
                  type="text"
                  maxLength={60}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ej. Hyper Reactor"
                  className="w-full rounded-xl bg-[#F6F8FC] dark:bg-[#0A0A12] border border-[#E6ECF5] dark:border-white/10 px-3 py-2 text-sm text-[#0F172A] dark:text-[#F5F7FF]"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="dev-category" className="text-xs font-semibold text-slate-600 dark:text-[#9AA3B2]">
                  Categoría *
                </label>
                <select
                  id="dev-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as GameCategory)}
                  className="w-full rounded-xl bg-[#F6F8FC] dark:bg-[#0A0A12] border border-[#E6ECF5] dark:border-white/10 px-3 py-2 text-sm text-[#0F172A] dark:text-[#F5F7FF]"
                >
                  {GAME_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="dev-short" className="text-xs font-semibold text-slate-600 dark:text-[#9AA3B2]">
                Descripción corta (para tarjetas del catálogo)
              </label>
              <input
                id="dev-short"
                type="text"
                maxLength={180}
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                placeholder="Resumen breve en 1 línea..."
                className="w-full rounded-xl bg-[#F6F8FC] dark:bg-[#0A0A12] border border-[#E6ECF5] dark:border-white/10 px-3 py-2 text-sm text-[#0F172A] dark:text-[#F5F7FF]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="dev-desc" className="text-xs font-semibold text-slate-600 dark:text-[#9AA3B2]">
                Descripción completa (20–2000 caracteres) *
              </label>
              <textarea
                id="dev-desc"
                rows={4}
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explica la mecánica, modos de juego y objetivos..."
                className="w-full rounded-xl bg-[#F6F8FC] dark:bg-[#0A0A12] border border-[#E6ECF5] dark:border-white/10 px-3 py-2 text-sm text-[#0F172A] dark:text-[#F5F7FF]"
              />
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label htmlFor="dev-orientation" className="text-xs font-semibold text-slate-600 dark:text-[#9AA3B2]">
                  Orientación
                </label>
                <select
                  id="dev-orientation"
                  value={orientation}
                  onChange={(e) => setOrientation(e.target.value as GameOrientation)}
                  className="w-full rounded-xl bg-[#F6F8FC] dark:bg-[#0A0A12] border border-[#E6ECF5] dark:border-white/10 px-3 py-2 text-sm text-[#0F172A] dark:text-[#F5F7FF]"
                >
                  <option value="landscape">Horizontal</option>
                  <option value="portrait">Vertical</option>
                  <option value="any">Adaptable</option>
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="dev-age" className="text-xs font-semibold text-slate-600 dark:text-[#9AA3B2]">
                  Clasificación
                </label>
                <select
                  id="dev-age"
                  value={ageRating}
                  onChange={(e) => setAgeRating(e.target.value as GameAgeRating)}
                  className="w-full rounded-xl bg-[#F6F8FC] dark:bg-[#0A0A12] border border-[#E6ECF5] dark:border-white/10 px-3 py-2 text-sm text-[#0F172A] dark:text-[#F5F7FF]"
                >
                  <option value="all">Todas las edades</option>
                  <option value="7+">7+</option>
                  <option value="12+">12+</option>
                  <option value="16+">16+</option>
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="dev-version" className="text-xs font-semibold text-slate-600 dark:text-[#9AA3B2]">
                  Versión *
                </label>
                <input
                  id="dev-version"
                  type="text"
                  maxLength={20}
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  className="w-full rounded-xl bg-[#F6F8FC] dark:bg-[#0A0A12] border border-[#E6ECF5] dark:border-white/10 px-3 py-2 text-sm font-mono-tabular text-[#0F172A] dark:text-[#F5F7FF]"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="dev-controls" className="text-xs font-semibold text-slate-600 dark:text-[#9AA3B2]">
                  Controles
                </label>
                <input
                  id="dev-controls"
                  type="text"
                  maxLength={300}
                  value={controls}
                  onChange={(e) => setControls(e.target.value)}
                  className="w-full rounded-xl bg-[#F6F8FC] dark:bg-[#0A0A12] border border-[#E6ECF5] dark:border-white/10 px-3 py-2 text-sm text-[#0F172A] dark:text-[#F5F7FF]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="dev-tags" className="text-xs font-semibold text-slate-600 dark:text-[#9AA3B2]">
                  Etiquetas (máx. 6, separadas por coma)
                </label>
                <input
                  id="dev-tags"
                  type="text"
                  value={tagsRaw}
                  onChange={(e) => setTagsRaw(e.target.value)}
                  className="w-full rounded-xl bg-[#F6F8FC] dark:bg-[#0A0A12] border border-[#E6ECF5] dark:border-white/10 px-3 py-2 text-sm text-[#0F172A] dark:text-[#F5F7FF]"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="dev-langs" className="text-xs font-semibold text-slate-600 dark:text-[#9AA3B2]">
                  Idiomas soportados
                </label>
                <input
                  id="dev-langs"
                  type="text"
                  value={languagesRaw}
                  onChange={(e) => setLanguagesRaw(e.target.value)}
                  className="w-full rounded-xl bg-[#F6F8FC] dark:bg-[#0A0A12] border border-[#E6ECF5] dark:border-white/10 px-3 py-2 text-sm text-[#0F172A] dark:text-[#F5F7FF]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="dev-changelog" className="text-xs font-semibold text-slate-600 dark:text-[#9AA3B2]">
                  Notas de versión (changelog)
                </label>
                <input
                  id="dev-changelog"
                  type="text"
                  maxLength={500}
                  value={changelog}
                  onChange={(e) => setChangelog(e.target.value)}
                  placeholder="Cambios en esta compilación..."
                  className="w-full rounded-xl bg-[#F6F8FC] dark:bg-[#0A0A12] border border-[#E6ECF5] dark:border-white/10 px-3 py-2 text-sm text-[#0F172A] dark:text-[#F5F7FF]"
                />
              </div>
            </div>

            {formErrors.length > 0 && (
              <div className="rounded-xl bg-[#F43F5E]/10 border border-[#F43F5E]/40 p-3 space-y-1">
                {formErrors.map((err) => (
                  <p key={err} className="text-xs font-semibold text-[#F43F5E]">
                    {err}
                  </p>
                ))}
              </div>
            )}

            {scanWarnings.length > 0 && (
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/40 p-3 space-y-1">
                <p className="text-xs font-bold text-amber-600 dark:text-amber-400">
                  Advertencias del escáner estático:
                </p>
                {scanWarnings.map((w) => (
                  <p key={w} className="text-xs text-amber-700 dark:text-amber-300">
                    · {w}
                  </p>
                ))}
              </div>
            )}

            {submitSuccess && (
              <div className="rounded-xl bg-[#10B981]/10 border border-[#10B981]/40 p-3 flex items-center gap-2 text-xs text-[#10B981] font-bold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{submitSuccess}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                disabled={submitting || mediaBusy || zipBusy || loadingExistingBundle}
                onClick={() => void handleSaveOrSubmit('draft')}
                className="px-4 py-2.5 rounded-xl border border-[#E6ECF5] dark:border-white/15 text-xs font-bold text-[#0F172A] dark:text-[#F5F7FF] hover:border-[#FF5A36] disabled:opacity-60"
              >
                Guardar borrador
              </button>
              <button
                type="button"
                disabled={submitting || mediaBusy || zipBusy || loadingExistingBundle}
                onClick={() => void handleSaveOrSubmit('pending_review')}
                className="px-5 py-2.5 rounded-xl playboost-cta-gradient text-white text-sm font-bold disabled:opacity-60 shadow-sm"
              >
                {submitting ? 'Enviando...' : 'Enviar a revisión'}
              </button>
              {account?.isAdmin && (
                <button
                  type="button"
                  disabled={submitting || mediaBusy || zipBusy || loadingExistingBundle}
                  onClick={() => void handleSaveOrSubmit('published')}
                  className="px-5 py-2.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-sm font-bold disabled:opacity-60 shadow-sm"
                >
                  Publicar ahora (Admin)
                </button>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: MEDIA UPLOADS (COVER + CAROUSEL + HOVER TRAILER) + VERSION HISTORY */}
          <div className="lg:col-span-5 space-y-6">
            {/* 1. 16:9 Cover Upload */}
            <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
                  <ImagePlus className="w-4 h-4 text-[#FF5A36]" />
                  <span>Imagen de portada 16:9 *</span>
                </span>
                <span className="text-[11px] text-slate-500 dark:text-[#9AA3B2]">JPG/PNG/WebP &lt; 2 MB</span>
              </div>

              {thumbnailUrl ? (
                <div className="relative aspect-16/9 rounded-xl overflow-hidden bg-slate-900 border border-[#E6ECF5] dark:border-white/10">
                  <img src={thumbnailUrl} alt="Vista previa de portada" className="w-full h-full object-cover" />
                </div>
              ) : (
                <div className="aspect-16/9 rounded-xl border-2 border-dashed border-[#E6ECF5] dark:border-white/15 flex items-center justify-center text-xs text-slate-500 dark:text-[#9AA3B2]">
                  Sube una portada 16:9 obligatoria
                </div>
              )}

              <input
                aria-label="Subir imagen de portada 16:9"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void handleCoverUpload(e)}
                className="w-full text-xs text-slate-500 dark:text-[#9AA3B2] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#FF5A36] file:text-white cursor-pointer"
              />
            </section>

            {/* 2. Carousel Screenshots (up to 5) */}
            <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
                  <Images className="w-4 h-4 text-[#10B981]" />
                  <span>Carrusel de capturas ({screenshots.length}/5)</span>
                </span>
                <span className="text-[11px] text-slate-500 dark:text-[#9AA3B2]">16:9 &lt; 2 MB</span>
              </div>

              {screenshots.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {screenshots.map((shot, idx) => (
                    <div key={idx} className="relative aspect-16/9 rounded-lg overflow-hidden bg-slate-900 group">
                      <img src={shot} alt={`Captura ${idx + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        aria-label={`Quitar captura ${idx + 1}`}
                        onClick={() => setScreenshots((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute top-1 right-1 p-1 rounded-md bg-black/75 text-white hover:bg-[#F43F5E]"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {screenshots.length < 5 && (
                <input
                  aria-label="Subir imágenes del carrusel"
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleScreenshotsUpload(e)}
                  className="w-full text-xs text-slate-500 dark:text-[#9AA3B2] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-slate-200 dark:file:bg-white/10 file:text-[#0F172A] dark:file:text-[#F5F7FF]"
                />
              )}
            </section>

            {/* 3. Hover Trailer Video */}
            <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
                  <Film className="w-4 h-4 text-[#00C2FF]" />
                  <span>Tráiler en video (auto-reproduce al pasar el ratón)</span>
                </span>
              </div>

              <input
                aria-label="Subir archivo de video tráiler"
                type="file"
                accept="video/mp4,video/webm"
                onChange={(e) => void handleTrailerUpload(e)}
                className="w-full text-xs text-slate-500 dark:text-[#9AA3B2] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-slate-200 dark:file:bg-white/10 file:text-[#0F172A] dark:file:text-[#F5F7FF]"
              />

              <div className="space-y-1">
                <label htmlFor="dev-trailer-url" className="text-[11px] text-slate-500 dark:text-[#9AA3B2]">
                  O pega una URL directa (.mp4/.webm) o de YouTube
                </label>
                <input
                  id="dev-trailer-url"
                  type="url"
                  value={trailerUrl.startsWith('data:') ? '' : trailerUrl}
                  onChange={(e) => setTrailerUrl(e.target.value)}
                  placeholder="https://youtube.com/watch?v=... o https://.../trailer.mp4"
                  className="w-full rounded-xl bg-[#F6F8FC] dark:bg-[#0A0A12] border border-[#E6ECF5] dark:border-white/10 px-3 py-2 text-xs text-[#0F172A] dark:text-[#F5F7FF]"
                />
              </div>

              {(directTrailer || ytTrailer) && (
                <div className="relative aspect-16/9 rounded-xl overflow-hidden bg-black">
                  {directTrailer ? (
                    <video src={directTrailer} autoPlay muted loop playsInline className="w-full h-full object-cover" />
                  ) : (
                    ytTrailer && (
                      <iframe src={ytTrailer} title="Vista previa del tráiler" className="w-full h-full border-0" />
                    )
                  )}
                </div>
              )}
            </section>

            {/* 4. Version History */}
            {versions.length > 0 && (
              <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-5 space-y-3">
                <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
                  <FolderGit2 className="w-4 h-4 text-[#7C5CFF]" />
                  <span>Historial de versiones ({versions.length})</span>
                </span>
                <div className="divide-y divide-[#E6ECF5] dark:divide-white/5 text-xs">
                  {versions.map((v) => (
                    <div key={v.id} className="py-2 space-y-0.5">
                      <div className="flex items-center justify-between font-mono-tabular">
                        <span className="font-bold text-[#0F172A] dark:text-[#F5F7FF]">v{v.version}</span>
                        <span className="text-[#00C2FF] font-semibold">{v.reviewStatus}</span>
                      </div>
                      {v.changelog && <p className="text-slate-500 dark:text-[#9AA3B2]">{v.changelog}</p>}
                      <p className="text-[11px] text-slate-400 font-mono-tabular truncate">
                        SHA-256: {v.hash.slice(0, 16)}... · {(v.sizeBytes / 1024).toFixed(1)} KB
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      )}

      {/* Local Uploaded ZIP Sandbox Preview Modal */}
      {showBundlePreview && htmlBundle && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Vista previa del paquete subido"
          className={`fixed inset-0 z-50 bg-black/80 flex items-center justify-center ${
            previewFullscreen ? 'p-0' : 'p-4'
          }`}
        >
          <div
            className={
              previewFullscreen
                ? 'w-screen h-screen bg-black flex flex-col overflow-hidden'
                : 'w-full max-w-4xl h-[540px] rounded-2xl overflow-hidden bg-[#0A0A12] border border-white/15 shadow-2xl flex flex-col'
            }
          >
            <div className="px-4 py-3 bg-[#12121C] border-b border-white/10 flex items-center justify-between text-xs text-white shrink-0">
              <span className="font-bold truncate">
                Vista previa sandbox del archivo real ({zipFileName || title || 'Build HTML5'})
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewFullscreen((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold"
                >
                  {previewFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  <span>{previewFullscreen ? 'Ventana' : 'Completa'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewFullscreen(false);
                    setShowBundlePreview(false);
                  }}
                  className="p-1 rounded-lg hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="w-full flex-1 min-h-0 bg-black">
              {waitingPreviewVendors ? (
                <div className="w-full h-full flex items-center justify-center text-xs text-slate-300">
                  Cargando runtime WebGL / Three.js...
                </div>
              ) : (
                <iframe
                  key={`${editingGameId || 'dev-preview'}-${zipFileName}-${Boolean(previewVendors.three)}-${Boolean(previewVendors.pixi)}`}
                  title="Sandbox de build subido"
                  srcDoc={prepareSandboxedGameHtml(htmlBundle, editingGameId || 'dev-preview', previewVendors)}
                  sandbox="allow-scripts allow-pointer-lock"
                  allow="fullscreen"
                  className="w-full h-full border-0 block"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ANALYTICS */}
      {tab === 'analytics' && (
        <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-6 space-y-5">
          <div>
            <h2 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
              Analíticas y rendimiento real
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">
              Métricas en vivo sincronizadas desde Firestore por título publicado.
            </p>
          </div>

          {myGames.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-[#9AA3B2] py-6 text-center">
              Publica tu primer juego para visualizar sus métricas reales.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E6ECF5] dark:border-white/10 text-slate-500 dark:text-[#9AA3B2]">
                  <tr>
                    <th className="py-2.5 pr-4 font-semibold">Juego</th>
                    <th className="py-2.5 px-3 font-semibold">Estado</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Plays</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Likes</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Comentarios</th>
                    <th className="py-2.5 pl-3 font-semibold text-right">Rating</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6ECF5] dark:divide-white/5 font-mono-tabular">
                  {myGames.map((g) => (
                    <tr key={g.id} className="hover:bg-[#F6F8FC] dark:hover:bg-white/[0.02]">
                      <td className="py-3 pr-4 font-sans font-bold text-[#0F172A] dark:text-[#F5F7FF]">
                        {g.title}
                      </td>
                      <td className="py-3 px-3 font-sans">{g.status}</td>
                      <td className="py-3 px-3 text-right">{formatCompactNumber(g.playsCount)}</td>
                      <td className="py-3 px-3 text-right">{formatCompactNumber(g.likesCount)}</td>
                      <td className="py-3 px-3 text-right">{g.commentsCount}</td>
                      <td className="py-3 pl-3 text-right text-[#10B981] font-bold">
                        {getAverageRating(g.ratingSum, g.ratingCount).toFixed(1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 4: EARNINGS PLACEHOLDER */}
      {tab === 'earnings' && (
        <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-xl font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
                Ganancias y Reparto de Ingresos — Próximamente (Fase 2)
              </h2>
              <p className="text-sm text-slate-600 dark:text-[#9AA3B2]">
                Los anuncios in-game y los pagos mediante Stripe Connect permanecen desactivados por feature flag hasta Fase 2.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00C2FF] shrink-0">
              <ShieldAlert className="w-4 h-4" />
              <span>
                {FEATURE_FLAGS.payments && FEATURE_FLAGS.ads
                  ? 'Monetización activa'
                  : 'Anuncios y pagos OFF'}
              </span>
            </span>
          </div>

          <div className="grid sm:grid-cols-3 gap-6 pt-4 border-t border-[#E6ECF5] dark:border-white/5">
            <div>
              <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">Reparto para el Developer</p>
              <p className="text-3xl font-extrabold text-[#10B981] font-mono-tabular">
                {REVENUE_SHARE.developerPercent}%
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">Comisión de Plataforma</p>
              <p className="text-3xl font-extrabold text-[#0F172A] dark:text-[#F5F7FF] font-mono-tabular">
                {REVENUE_SHARE.platformPercent}%
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">Umbral mínimo de retiro</p>
              <p className="text-3xl font-extrabold text-[#00C2FF] font-mono-tabular">
                ${REVENUE_SHARE.minPayoutUsd} USD
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
