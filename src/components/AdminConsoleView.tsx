import {
  BadgeCheck,
  Check,
  ClipboardList,
  Eye,
  Flag,
  Gamepad2,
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
} from '../services/arcadeService';
import {
  AppRoute,
  AuditLogRecord,
  DeveloperProfile,
  GameRecord,
  ReportRecord,
} from '../types/arcade';
import { GameFrame } from './GameFrame';

interface AdminConsoleViewProps {
  onGamesChanged: () => void;
  onNavigate: (route: AppRoute) => void;
}

export function AdminConsoleView({ onGamesChanged, onNavigate }: AdminConsoleViewProps) {
  const { account, signInWithGoogle } = useAuth();
  const [subTab, setSubTab] = useState<'review' | 'games' | 'users' | 'reports' | 'audit'>('review');
  const [games, setGames] = useState<GameRecord[]>([]);
  const [users, setUsers] = useState<DeveloperProfile[]>([]);
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [previewGame, setPreviewGame] = useState<GameRecord | null>(null);
  const [previewBundle, setPreviewBundle] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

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
      <div className="rounded-2xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 p-10 text-center space-y-4 max-w-xl mx-auto">
        <ShieldCheck className="w-8 h-8 text-[#7C5CFF] mx-auto" />
        <h1 className="text-xl font-bold text-slate-900 dark:text-[#F5F7FF]">
          Panel de Administración (Acceso Exclusivo)
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#9AA3B2]">
          Inicia sesión con la cuenta de Google administradora autorizada para acceder al panel de revisión y auditoría.
        </p>
        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          className="px-5 py-2.5 rounded-xl bg-[#7C5CFF] text-white text-sm font-semibold hover:bg-[#6A48EE]"
        >
          Acceder con Google
        </button>
      </div>
    );
  }

  if (!account.isAdmin) {
    return (
      <div className="rounded-2xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 p-10 text-center space-y-3 max-w-xl mx-auto">
        <h1 className="text-xl font-bold text-slate-900 dark:text-[#F5F7FF]">
          Acceso restringido a administración
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#9AA3B2]">
          Tu cuenta ({account.email}) no tiene privilegios de administración. Este panel está reservado exclusivamente para{' '}
          <span className="font-mono-tabular font-semibold">{ADMIN_EMAIL}</span>.
        </p>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'home' })}
          className="px-4 py-2 rounded-xl border border-slate-300 dark:border-white/15 text-xs font-semibold"
        >
          Volver al catálogo
        </button>
      </div>
    );
  }

  const pendingGames = games.filter((g) => g.status === 'pending_review');

  const handlePreview = async (game: GameRecord) => {
    setPreviewGame(game);
    const html = await fetchGameBundle(game.id);
    setPreviewBundle(html);
  };

  const handleDecision = async (game: GameRecord, decision: 'published' | 'rejected') => {
    const reason =
      decision === 'rejected'
        ? rejectReason.trim() || 'No cumple los requisitos técnicos o de contenido de Nexus.'
        : undefined;
    await reviewGameStatus(game, decision, reason, account);
    setGames((prev) =>
      prev.map((g) => (g.id === game.id ? { ...g, status: decision, rejectionReason: reason } : g)),
    );
    setRejectReason('');
    setPreviewGame(null);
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
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-[#F5F7FF]">
            Consola de Administración
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#9AA3B2]">
            Sesión verificada: <span className="font-mono-tabular text-[#A3E635]">{account.email}</span>
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Secciones de administración"
          className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#12121C] border border-slate-200 dark:border-white/10 overflow-x-auto max-w-full"
        >
          {[
            { id: 'review', label: `Revisión (${pendingGames.length})`, Icon: Eye },
            { id: 'games', label: `Juegos (${games.length})`, Icon: Gamepad2 },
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
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                subTab === id ? 'bg-[#7C5CFF] text-white' : 'text-slate-600 dark:text-[#9AA3B2]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* TAB: PENDING REVIEW QUEUE */}
      {subTab === 'review' && (
        <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-[#F5F7FF]">
            Cola de revisión ({pendingGames.length} pendientes)
          </h2>

          {loading ? (
            <div className="h-32 rounded-xl bg-slate-100 dark:bg-[#0A0A12] nexus-shimmer" />
          ) : pendingGames.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-[#9AA3B2] py-4">
              No hay juegos pendientes de revisión en este momento.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-white/5">
              {pendingGames.map((game) => (
                <div key={game.id} className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <img
                      src={game.thumbnailUrl}
                      alt={game.title}
                      className="w-28 aspect-16/9 rounded-lg object-cover bg-slate-900 shrink-0"
                    />
                    <div className="space-y-1">
                      <p className="text-base font-bold text-slate-900 dark:text-[#F5F7FF]">{game.title}</p>
                      <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">
                        {game.category} · {game.developerName} · v{game.version} · Escaneo:{' '}
                        <span className={game.scanStatus === 'passed' ? 'text-[#A3E635]' : 'text-[#FB7185]'}>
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
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-white/15 text-xs font-semibold"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Probar sandbox</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDecision(game, 'published')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#A3E635] text-slate-950 text-xs font-semibold"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Aprobar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDecision(game, 'rejected')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FB7185] text-white text-xs font-semibold"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Rechazar</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {pendingGames.length > 0 && (
            <div className="pt-2">
              <label htmlFor="admin-reject-reason" className="text-xs text-slate-500 dark:text-[#9AA3B2]">
                Motivo de rechazo (si rechazas)
              </label>
              <input
                id="admin-reject-reason"
                type="text"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Ej. Ajustar controles o portada 16:9"
                className="mt-1 w-full max-w-md rounded-xl bg-slate-50 dark:bg-[#0A0A12] border border-slate-200 dark:border-white/10 px-3 py-2 text-xs text-slate-900 dark:text-[#F5F7FF]"
              />
            </div>
          )}
        </section>
      )}

      {previewGame && subTab === 'review' && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 dark:text-[#F5F7FF]">
              Sandbox de revisión: {previewGame.title}
            </h3>
            <button
              type="button"
              onClick={() => setPreviewGame(null)}
              className="text-xs text-[#FB7185] font-semibold"
            >
              Cerrar vista previa
            </button>
          </div>
          <GameFrame game={previewGame} bundleHtml={previewBundle} onReportClick={() => {}} />
        </section>
      )}

      {/* TAB: ALL GAMES MANAGEMENT */}
      {subTab === 'games' && (
        <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-[#F5F7FF]">
            Catálogo completo ({games.length} registros)
          </h2>
          {games.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-[#9AA3B2]">No hay juegos registrados todavía.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-white/5">
              {games.map((g) => (
                <div key={g.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-[#F5F7FF]">{g.title}</p>
                    <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">
                      {g.category} · {g.developerName} · Estado: {g.status} · v{g.version}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {g.status !== 'published' && (
                      <button
                        type="button"
                        onClick={() => void handleDecision(g, 'published')}
                        className="px-3 py-1.5 rounded-lg bg-[#A3E635] text-slate-950 text-xs font-semibold"
                      >
                        Publicar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDeleteGame(g)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#FB7185]/40 text-[#FB7185] text-xs font-semibold"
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
        <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-[#F5F7FF]">
            Cuentas y Developers ({users.length})
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-white/5">
            {users.map((u) => (
              <div key={u.uid} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-[#F5F7FF] inline-flex items-center gap-1.5">
                    <span>{u.username}</span>
                    {u.isVerifiedDev && <BadgeCheck className="w-4 h-4 text-[#22D3EE]" />}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-[#9AA3B2]">
                    Tipo: {u.accountType} · Seguidores: {u.followersCount}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleVerified(u)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-white/15 text-xs font-semibold"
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
        <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-[#F5F7FF]">
            Reportes ({reports.filter((r) => r.status === 'open').length} abiertos)
          </h2>
          {reports.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-[#9AA3B2]">No hay reportes registrados.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-white/5">
              {reports.map((rep) => (
                <div key={rep.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-[#F5F7FF]">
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
                        className="px-3 py-1.5 rounded-lg bg-[#A3E635] text-slate-950 text-xs font-semibold"
                      >
                        Resolver
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleResolveReport(rep, 'dismissed')}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-white/15 text-xs font-semibold"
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
        <section className="rounded-2xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-[#F5F7FF]">
            Registro de auditoría ({auditLogs.length})
          </h2>
          {auditLogs.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-[#9AA3B2]">Aún no hay eventos registrados.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-white/5 text-xs">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono-tabular font-semibold text-[#22D3EE]">{log.action}</span>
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
