import {
  BadgeCheck,
  Check,
  ClipboardList,
  Cpu,
  Eye,
  FileArchive,
  Flag,
  Gamepad2,
  Gauge,
  LayoutGrid,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { ADMIN_EMAIL } from '../config/featureFlags';
import { useAuth } from '../context/AuthContext';
import {
  deleteGameAdmin,
  fetchAllGamesForAdmin,
  fetchAuditLogs,
  fetchGameBundle,
  fetchOpenReports,
  fetchUsersForAdmin,
  resolveReportStatus,
  reviewGameStatus,
  toggleVerifiedDeveloper,
  updateGameBentoAdmin,
} from '../services/arcadeService';
import {
  AppRoute,
  AuditLogRecord,
  BentoSize,
  DeveloperProfile,
  GameBadge,
  GameRecord,
  ReportRecord,
} from '../types/arcade';
import { GameFrame } from './GameFrame';

interface AdminConsoleViewProps {
  onGamesChanged: () => void;
  onNavigate: (route: AppRoute) => void;
}

const BENTO_OPTIONS: BentoSize[] = ['1x1', '1x2', '2x2', '3x2'];
const BADGE_OPTIONS: GameBadge[] = ['none', 'Nuevo', 'Trending', 'Top'];

export function AdminConsoleView({ onGamesChanged, onNavigate }: AdminConsoleViewProps) {
  const { account, signInWithGoogle } = useAuth();
  const [subTab, setSubTab] = useState<'review' | 'games' | 'users' | 'reports' | 'audit'>('review');
  const [games, setGames] = useState<GameRecord[]>([]);
  const [users, setUsers] = useState<DeveloperProfile[]>([]);
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [loading, setLoading] = useState(false);

  // 3-panel Review selection
  const [previewGame, setPreviewGame] = useState<GameRecord | null>(null);
  const [previewBundle, setPreviewBundle] = useState<string | null>(null);
  const [bundleLoading, setBundleLoading] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [curatedBento, setCuratedBento] = useState<BentoSize>('1x1');
  const [curatedBadge, setCuratedBadge] = useState<GameBadge>('Nuevo');
  const [curatedFps, setCuratedFps] = useState(false);

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const [gList, rList, uList, aList] = await Promise.all([
        fetchAllGamesForAdmin(),
        fetchOpenReports(),
        fetchUsersForAdmin(),
        fetchAuditLogs(),
      ]);
      setGames(gList);
      setReports(rList);
      setUsers(uList);
      setAuditLogs(aList);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (account?.isAdmin) {
      void loadAdminData();
    }
  }, [account]);

  if (!account) {
    return (
      <div className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-10 text-center space-y-4 max-w-xl mx-auto">
        <ShieldCheck className="w-8 h-8 text-[#FF5A36] mx-auto" />
        <h1 className="text-xl font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
          Panel de Administración (Acceso Exclusivo)
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#9AA3B2]">
          Inicia sesión con la cuenta de Google administradora autorizada para acceder al panel de revisión, curación Bento y auditoría.
        </p>
        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          className="px-5 py-2.5 rounded-xl playboost-cta-gradient text-white text-sm font-bold"
        >
          Acceder con Google
        </button>
      </div>
    );
  }

  if (!account.isAdmin) {
    return (
      <div className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-10 text-center space-y-3 max-w-xl mx-auto">
        <h1 className="text-xl font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
          Acceso restringido a administración
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#9AA3B2]">
          Tu cuenta ({account.email}) no tiene privilegios de administración. Este panel está reservado exclusivamente para{' '}
          <span className="font-mono-tabular font-bold">{ADMIN_EMAIL}</span>.
        </p>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'home' })}
          className="px-4 py-2 rounded-xl border border-[#E6ECF5] dark:border-white/15 text-xs font-bold"
        >
          Volver al catálogo
        </button>
      </div>
    );
  }

  const pendingGames = games.filter((g) => g.status === 'pending_review');

  const handlePreview = async (game: GameRecord) => {
    setPreviewGame(game);
    setCuratedBento(game.bentoSize || '1x1');
    setCuratedBadge(game.badge || 'Nuevo');
    setCuratedFps(Boolean(game.fpsVerified));
    setBundleLoading(true);
    setPreviewBundle(null);
    try {
      const html = await fetchGameBundle(game.id);
      setPreviewBundle(html);
    } finally {
      setBundleLoading(false);
    }
  };

  const handleDecision = async (game: GameRecord, decision: 'published' | 'rejected') => {
    const reason =
      decision === 'rejected'
        ? rejectReason.trim() || 'No cumple los requisitos técnicos o de contenido de Playboost.'
        : undefined;
    await reviewGameStatus(game, decision, reason, account);
    if (decision === 'published' && previewGame?.id === game.id) {
      await updateGameBentoAdmin(game, curatedBento, curatedBadge, curatedFps, account);
    }
    setGames((prev) =>
      prev.map((g) =>
        g.id === game.id
          ? {
              ...g,
              status: decision,
              rejectionReason: reason,
              ...(decision === 'published' && previewGame?.id === game.id
                ? { bentoSize: curatedBento, badge: curatedBadge, fpsVerified: curatedFps }
                : {}),
            }
          : g,
      ),
    );
    setRejectReason('');
    setPreviewGame(null);
    onGamesChanged();
    const aList = await fetchAuditLogs();
    setAuditLogs(aList);
  };

  const handleBentoUpdate = async (
    game: GameRecord,
    bentoSize: BentoSize,
    badge: GameBadge,
    fpsVerified: boolean,
  ) => {
    await updateGameBentoAdmin(game, bentoSize, badge, fpsVerified, account);
    setGames((prev) =>
      prev.map((g) => (g.id === game.id ? { ...g, bentoSize, badge, fpsVerified } : g)),
    );
    onGamesChanged();
    const aList = await fetchAuditLogs();
    setAuditLogs(aList);
  };

  const handleDeleteGame = async (game: GameRecord) => {
    await deleteGameAdmin(game, account);
    setGames((prev) => prev.filter((g) => g.id !== game.id));
    onGamesChanged();
    const aList = await fetchAuditLogs();
    setAuditLogs(aList);
  };

  const handleToggleVerified = async (u: DeveloperProfile) => {
    const next = !u.isVerifiedDev;
    await toggleVerifiedDeveloper(u.uid, next, account);
    setUsers((prev) => prev.map((x) => (x.uid === u.uid ? { ...x, isVerifiedDev: next } : x)));
    const aList = await fetchAuditLogs();
    setAuditLogs(aList);
  };

  const handleResolveReport = async (rep: ReportRecord, nextStatus: 'resolved' | 'dismissed') => {
    await resolveReportStatus(rep.id, nextStatus, account);
    setReports((prev) => prev.map((r) => (r.id === rep.id ? { ...r, status: nextStatus } : r)));
    const aList = await fetchAuditLogs();
    setAuditLogs(aList);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
            Consola de Administración Playboost
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#9AA3B2]">
            Sesión verificada: <span className="font-mono-tabular font-bold text-[#10B981]">{account.email}</span>
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Secciones de administración"
          className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 overflow-x-auto max-w-full"
        >
          {[
            { id: 'review', label: `Revisión (${pendingGames.length})`, Icon: Eye },
            { id: 'games', label: `Catálogo y Bento (${games.length})`, Icon: Gamepad2 },
            { id: 'users', label: `Usuarios (${users.length})`, Icon: Users },
            { id: 'reports', label: `Reportes (${reports.filter((r) => r.status === 'open').length})`, Icon: Flag },
            { id: 'audit', label: 'Auditoría', Icon: ClipboardList },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              role="tab"
              type="button"
              aria-selected={subTab === id}
              onClick={() => setSubTab(id as typeof subTab)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${
                subTab === id ? 'playboost-cta-gradient text-white' : 'text-slate-600 dark:text-[#9AA3B2]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* TAB: PENDING REVIEW QUEUE + 3-PANEL REVIEW */}
      {subTab === 'review' && (
        <div className="space-y-6">
          <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-6 space-y-4">
            <h2 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
              Cola de revisión ({pendingGames.length} pendientes)
            </h2>

            {loading ? (
              <div className="h-32 rounded-xl bg-slate-100 dark:bg-[#0A0A12] nexus-shimmer" />
            ) : pendingGames.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-[#9AA3B2] py-4">
                No hay juegos pendientes de revisión en este momento.
              </p>
            ) : (
              <div className="divide-y divide-[#E6ECF5] dark:divide-white/5">
                {pendingGames.map((game) => (
                  <div key={game.id} className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <img
                        src={game.thumbnailUrl}
                        alt={game.title}
                        className="w-28 aspect-16/9 rounded-lg object-cover bg-slate-900 shrink-0"
                      />
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <p className="text-base font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">{game.title}</p>
                          {game.madeWithNexus && (
                            <span className="px-1.5 py-0.5 rounded-md bg-[#7C5CFF]/15 text-[#7C5CFF] text-[10px] font-bold">
                              Nexus 1.2
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">
                          {game.category} · {game.developerName} · v{game.version} · Escaneo:{' '}
                          <span className={game.scanStatus === 'passed' ? 'text-[#10B981] font-bold' : 'text-[#F43F5E] font-bold'}>
                            {game.scanStatus === 'passed' ? 'Limpio' : 'Marcado'}
                          </span>
                        </p>
                        <p className="text-xs text-slate-600 dark:text-[#9AA3B2] max-w-2xl">
                          {game.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handlePreview(game)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E6ECF5] dark:border-white/15 text-xs font-bold hover:border-[#00C2FF]"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#00C2FF]" />
                        <span>Inspeccionar (3 paneles)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDecision(game, 'published')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#10B981] text-white text-xs font-bold"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Aprobar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDecision(game, 'rejected')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F43F5E] text-white text-xs font-bold"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Rechazar</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 3-PANEL REVIEW WORKSPACE */}
          {previewGame && (
            <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#FF5A36]/40 p-6 space-y-5 shadow-lg">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
                    Revisión técnica en 3 paneles: {previewGame.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">
                    Verifica la ejecución real del ZIP, revisa el manifiesto de archivos y define su tamaño Bento en portada.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewGame(null)}
                  className="text-xs text-[#F43F5E] font-bold hover:underline"
                >
                  Cerrar inspector
                </button>
              </div>

              <div className="grid lg:grid-cols-12 gap-5 items-start">
                {/* Panel 1: Live Sandbox */}
                <div className="lg:col-span-7">
                  <GameFrame
                    game={previewGame}
                    bundleHtml={previewBundle}
                    bundleLoading={bundleLoading}
                    onReportClick={() => {}}
                  />
                </div>

                {/* Panel 2 + Panel 3: Security/Manifest + Bento Boost Controls */}
                <div className="lg:col-span-5 space-y-4">
                  {/* Panel 2: Security & Manifest */}
                  <div className="rounded-xl bg-[#F6F8FC] dark:bg-[#0A0A12] border border-[#E6ECF5] dark:border-white/10 p-4 space-y-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
                        <FileArchive className="w-4 h-4 text-[#00C2FF]" />
                        <span>Manifiesto y Seguridad</span>
                      </span>
                      <span className={previewGame.scanStatus === 'passed' ? 'text-[#10B981] font-bold' : 'text-[#F43F5E] font-bold'}>
                        {previewGame.scanStatus === 'passed' ? 'Escaneo Limpio' : 'Alertas Detectadas'}
                      </span>
                    </div>

                    {previewGame.madeWithNexus && (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#7C5CFF]/15 text-[#7C5CFF] font-bold">
                        <Cpu className="w-3.5 h-3.5" />
                        <span>Compilado con Nexus Engine 1.2</span>
                      </div>
                    )}

                    {previewGame.scanFindings && previewGame.scanFindings.length > 0 && (
                      <div className="rounded-lg bg-[#F43F5E]/10 p-2.5 text-[#F43F5E] space-y-1">
                        {previewGame.scanFindings.map((f) => (
                          <p key={f}>· {f}</p>
                        ))}
                      </div>
                    )}

                    <div>
                      <p className="text-slate-500 dark:text-[#9AA3B2] mb-1">
                        Archivos detectados ({previewGame.zipManifest?.length || 0}):
                      </p>
                      <div className="max-h-28 overflow-y-auto font-mono-tabular text-[11px] text-slate-600 dark:text-[#9AA3B2] space-y-0.5">
                        {previewGame.zipManifest && previewGame.zipManifest.length > 0 ? (
                          previewGame.zipManifest.map((file) => <div key={file}>{file}</div>)
                        ) : (
                          <div>Sin manifiesto detallado (HTML único)</div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Panel 3: Bento Size Boost & Curate Decision */}
                  <div className="rounded-xl bg-[#F6F8FC] dark:bg-[#0A0A12] border border-[#E6ECF5] dark:border-white/10 p-4 space-y-4 text-xs">
                    <div className="flex items-center gap-1.5 font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
                      <LayoutGrid className="w-4 h-4 text-[#FF5A36]" />
                      <span>Curación Bento y Decisión</span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label htmlFor="curate-bento" className="text-[11px] font-semibold text-slate-500">
                          Tamaño Bento Grid
                        </label>
                        <select
                          id="curate-bento"
                          value={curatedBento}
                          onChange={(e) => setCuratedBento(e.target.value as BentoSize)}
                          className="w-full rounded-lg bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 px-2.5 py-2 font-mono-tabular"
                        >
                          {BENTO_OPTIONS.map((b) => (
                            <option key={b} value={b}>
                              {b} {b === '2x2' ? '(Destacado)' : b === '3x2' ? '(Hero)' : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="curate-badge" className="text-[11px] font-semibold text-slate-500">
                          Insignia
                        </label>
                        <select
                          id="curate-badge"
                          value={curatedBadge}
                          onChange={(e) => setCuratedBadge(e.target.value as GameBadge)}
                          className="w-full rounded-lg bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 px-2.5 py-2"
                        >
                          {BADGE_OPTIONS.map((b) => (
                            <option key={b} value={b}>
                              {b}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <label className="flex items-center gap-2 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={curatedFps}
                        onChange={(e) => setCuratedFps(e.target.checked)}
                        className="accent-[#10B981]"
                      />
                      <Gauge className="w-4 h-4 text-[#10B981]" />
                      <span>Marcar 60 FPS Verificados</span>
                    </label>

                    <div className="space-y-1">
                      <label htmlFor="admin-reject-reason" className="text-[11px] font-semibold text-slate-500">
                        Motivo de rechazo (si rechazas)
                      </label>
                      <input
                        id="admin-reject-reason"
                        type="text"
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="Ej. Ajustar controles o portada 16:9"
                        className="w-full rounded-lg bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 px-3 py-2"
                      />
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void handleDecision(previewGame, 'published')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#10B981] text-white font-bold"
                      >
                        <Check className="w-4 h-4" />
                        <span>Aprobar y Publicar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDecision(previewGame, 'rejected')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#F43F5E] text-white font-bold"
                      >
                        <X className="w-4 h-4" />
                        <span>Rechazar</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB: ALL GAMES MANAGEMENT + BENTO SIZE BOOST */}
      {subTab === 'games' && (
        <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
            Catálogo completo y Boost Bento ({games.length} registros)
          </h2>
          {games.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-[#9AA3B2]">No hay juegos registrados todavía.</p>
          ) : (
            <div className="divide-y divide-[#E6ECF5] dark:divide-white/5">
              {games.map((g) => (
                <div key={g.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">{g.title}</p>
                    <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">
                      {g.category} · {g.developerName} · Estado: {g.status} · v{g.version}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <select
                      aria-label={`Tamaño Bento de ${g.title}`}
                      value={g.bentoSize || '1x1'}
                      onChange={(e) =>
                        void handleBentoUpdate(
                          g,
                          e.target.value as BentoSize,
                          g.badge || 'none',
                          Boolean(g.fpsVerified),
                        )
                      }
                      className="rounded-lg bg-[#F6F8FC] dark:bg-[#0A0A12] border border-[#E6ECF5] dark:border-white/10 px-2 py-1.5 font-mono-tabular"
                    >
                      {BENTO_OPTIONS.map((b) => (
                        <option key={b} value={b}>
                          Bento {b}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label={`Insignia de ${g.title}`}
                      value={g.badge || 'none'}
                      onChange={(e) =>
                        void handleBentoUpdate(
                          g,
                          g.bentoSize || '1x1',
                          e.target.value as GameBadge,
                          Boolean(g.fpsVerified),
                        )
                      }
                      className="rounded-lg bg-[#F6F8FC] dark:bg-[#0A0A12] border border-[#E6ECF5] dark:border-white/10 px-2 py-1.5"
                    >
                      {BADGE_OPTIONS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() =>
                        void handleBentoUpdate(
                          g,
                          g.bentoSize || '1x1',
                          g.badge || 'none',
                          !g.fpsVerified,
                        )
                      }
                      className={`px-2.5 py-1.5 rounded-lg border font-bold ${
                        g.fpsVerified
                          ? 'border-[#10B981] bg-[#10B981]/10 text-[#10B981]'
                          : 'border-[#E6ECF5] dark:border-white/15 text-slate-500'
                      }`}
                    >
                      60 FPS
                    </button>

                    {g.status !== 'published' && (
                      <button
                        type="button"
                        onClick={() => void handleDecision(g, 'published')}
                        className="px-3 py-1.5 rounded-lg bg-[#10B981] text-white font-bold"
                      >
                        Publicar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDeleteGame(g)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#F43F5E]/40 text-[#F43F5E] font-bold"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Eliminar</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB: USERS */}
      {subTab === 'users' && (
        <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
            Cuentas y Developers ({users.length})
          </h2>
          <div className="divide-y divide-[#E6ECF5] dark:divide-white/5">
            {users.map((u) => (
              <div key={u.uid} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-[#0F172A] dark:text-[#F5F7FF] inline-flex items-center gap-1.5">
                    <span>{u.username}</span>
                    {u.isVerifiedDev && <BadgeCheck className="w-4 h-4 text-[#00C2FF]" />}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">
                    Tipo: {u.accountType} · Seguidores: {u.followersCount}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleVerified(u)}
                  className="px-3 py-1.5 rounded-lg border border-[#E6ECF5] dark:border-white/15 text-xs font-bold hover:border-[#00C2FF]"
                >
                  {u.isVerifiedDev ? 'Quitar verificado' : 'Verificar developer'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB: REPORTS */}
      {subTab === 'reports' && (
        <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
            Reportes ({reports.filter((r) => r.status === 'open').length} abiertos)
          </h2>
          {reports.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-[#9AA3B2]">No hay reportes registrados.</p>
          ) : (
            <div className="divide-y divide-[#E6ECF5] dark:divide-white/5">
              {reports.map((rep) => (
                <div key={rep.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#0F172A] dark:text-[#F5F7FF]">
                      {rep.targetType === 'game' ? 'Juego' : 'Comentario'} · {rep.reason}
                    </p>
                    {rep.details && <p className="text-xs text-slate-600 dark:text-[#9AA3B2]">{rep.details}</p>}
                    <p className="text-xs text-slate-400 font-mono-tabular">
                      Objetivo: {rep.targetId} · Estado: {rep.status}
                    </p>
                  </div>
                  {rep.status === 'open' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleResolveReport(rep, 'resolved')}
                        className="px-3 py-1.5 rounded-lg bg-[#10B981] text-white text-xs font-bold"
                      >
                        Resolver
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleResolveReport(rep, 'dismissed')}
                        className="px-3 py-1.5 rounded-lg border border-[#E6ECF5] dark:border-white/15 text-xs font-bold"
                      >
                        Descartar
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB: AUDIT LOGS */}
      {subTab === 'audit' && (
        <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
            Registro de auditoría ({auditLogs.length})
          </h2>
          {auditLogs.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-[#9AA3B2]">Aún no hay eventos registrados.</p>
          ) : (
            <div className="divide-y divide-[#E6ECF5] dark:divide-white/5 text-xs">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono-tabular font-bold text-[#00C2FF]">{log.action}</span>
                    <span className="text-slate-600 dark:text-[#9AA3B2] ml-2">{log.details}</span>
                  </div>
                  <span className="text-slate-400 font-mono-tabular">
                    {log.actorEmail} · {new Date(log.createdAtMs).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
