import React, { useCallback, useEffect, useState } from 'react';
import { AdminConsoleView } from './components/AdminConsoleView';
import { DeveloperConsoleView } from './components/DeveloperConsoleView';
import { DeveloperProfileView } from './components/DeveloperProfileView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExploreView } from './components/ExploreView';
import { GameDetailView } from './components/GameDetailView';
import { HomeView } from './components/HomeView';
import { LegalView } from './components/LegalView';
import { Navbar } from './components/Navbar';
import { StudioView } from './components/StudioView';
import { AuthProvider } from './context/AuthContext';
import { fetchGameByIdOrSlug, fetchPublishedGames } from './services/arcadeService';
import { AppRoute, GAME_CATEGORIES, GameCategory, GameRecord } from './types/arcade';
import { soundFx } from './utils/soundFx';

function parseRouteFromLocation(): AppRoute {
  const path = window.location.pathname;
  if (path === '/studio') return { page: 'studio' };
  if (path === '/explore' || path === '/search') {
    const q = new URLSearchParams(window.location.search).get('q') || '';
    return { page: 'explore', category: 'Todos', query: q };
  }
  if (path.startsWith('/category/')) {
    const raw = decodeURIComponent(path.slice('/category/'.length));
    const found = GAME_CATEGORIES.find((c) => c.toLowerCase() === raw.toLowerCase());
    return { page: 'explore', category: (found || 'Todos') as GameCategory | 'Todos' };
  }
  if (path.startsWith('/game/')) {
    return { page: 'game', gameId: decodeURIComponent(path.slice('/game/'.length)) };
  }
  if (path === '/developer/games/new') {
    return { page: 'dev-console', tab: 'new' };
  }
  if (path.startsWith('/developer/games/')) {
    return {
      page: 'dev-console',
      tab: 'edit',
      editGameId: decodeURIComponent(path.slice('/developer/games/'.length)),
    };
  }
  if (path === '/developer/analytics') {
    return { page: 'dev-console', tab: 'analytics' };
  }
  if (path === '/developer') {
    return { page: 'dev-console', tab: 'dashboard' };
  }
  if (path.startsWith('/creator/')) {
    return { page: 'developer', developerId: decodeURIComponent(path.slice('/creator/'.length)) };
  }
  if (path.startsWith('/admin')) {
    return { page: 'admin' };
  }
  if (path.startsWith('/legal')) {
    return { page: 'legal', section: 'terms' };
  }
  return { page: 'home' };
}

function routeToPath(next: AppRoute): string {
  switch (next.page) {
    case 'home':
      return '/';
    case 'studio':
      return '/studio';
    case 'explore':
      if (next.category && next.category !== 'Todos') {
        return `/category/${encodeURIComponent(next.category)}`;
      }
      return next.query ? `/explore?q=${encodeURIComponent(next.query)}` : '/explore';
    case 'game':
      return `/game/${encodeURIComponent(next.gameId)}`;
    case 'developer':
      return `/creator/${encodeURIComponent(next.developerId)}`;
    case 'dev-console':
      if (next.tab === 'edit' && next.editGameId) {
        return `/developer/games/${encodeURIComponent(next.editGameId)}`;
      }
      if (next.tab === 'new') return '/developer/games/new';
      if (next.tab === 'analytics') return '/developer/analytics';
      return '/developer';
    case 'admin':
      return '/admin';
    case 'legal':
      return '/legal';
  }
}

function NexusPortalShell() {
  const [route, setRoute] = useState<AppRoute>(() => parseRouteFromLocation());
  const [games, setGames] = useState<GameRecord[]>([]);
  const [directGame, setDirectGame] = useState<GameRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [darkMode, setDarkMode] = useState(true);
  const [muted, setMuted] = useState(true);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchPublishedGames();
      setGames(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    const onPopState = () => setRoute(parseRouteFromLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (route.page === 'game') {
      const found = games.find((g) => g.id === route.gameId || g.slug === route.gameId);
      if (!found) {
        void fetchGameByIdOrSlug(route.gameId).then((fetched) => setDirectGame(fetched));
      } else {
        setDirectGame(null);
      }
    }
  }, [route, games]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  const handleNavigate = (next: AppRoute) => {
    const targetPath = routeToPath(next);
    if (window.location.pathname + window.location.search !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    soundFx.setMuted(nextMuted);
    if (!nextMuted) soundFx.playPop(540);
  };

  const activeGame =
    route.page === 'game'
      ? games.find((g) => g.id === route.gameId || g.slug === route.gameId) || directGame
      : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7FB] dark:bg-[#0A0A12] text-slate-900 dark:text-[#F5F7FF]">
      <Navbar route={route} onNavigate={handleNavigate} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {route.page === 'home' && (
          <HomeView
            games={games}
            loading={loading}
            darkMode={darkMode}
            muted={muted}
            onToggleTheme={() => setDarkMode((d) => !d)}
            onToggleMute={handleToggleMute}
            onNavigate={handleNavigate}
          />
        )}

        {route.page === 'explore' && (
          <ExploreView
            games={games}
            initialCategory={route.category}
            initialQuery={route.query}
            onNavigate={handleNavigate}
          />
        )}

        {route.page === 'studio' && (
          <StudioView
            onGameCreated={(newGame) => {
              if (newGame.status === 'published') {
                setGames((prev) => [newGame, ...prev]);
              }
            }}
            onNavigate={handleNavigate}
          />
        )}

        {route.page === 'game' && activeGame && (
          <GameDetailView
            game={activeGame}
            allGames={games}
            onNavigate={handleNavigate}
            onUpdateGameLocal={(updated) =>
              setGames((prev) => prev.map((g) => (g.id === updated.id ? updated : g)))
            }
          />
        )}

        {route.page === 'game' && !activeGame && !loading && (
          <div className="rounded-2xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 p-10 text-center space-y-3 max-w-lg mx-auto">
            <h1 className="text-xl font-bold text-slate-900 dark:text-[#F5F7FF]">
              Juego no encontrado o pendiente de publicación
            </h1>
            <button
              type="button"
              onClick={() => handleNavigate({ page: 'home' })}
              className="px-4 py-2 rounded-xl bg-[#7C5CFF] text-white text-xs font-semibold"
            >
              Volver al catálogo
            </button>
          </div>
        )}

        {route.page === 'developer' && (
          <DeveloperProfileView
            developerId={route.developerId}
            allGames={games}
            onNavigate={handleNavigate}
          />
        )}

        {route.page === 'dev-console' && (
          <DeveloperConsoleView
            initialTab={route.tab}
            initialEditGameId={route.editGameId}
            onGameCreated={(newGame) => {
              if (newGame.status === 'published') {
                setGames((prev) => [newGame, ...prev]);
              }
            }}
            onGameUpdated={() => void loadCatalog()}
            onNavigate={handleNavigate}
          />
        )}

        {route.page === 'admin' && (
          <AdminConsoleView
            onGamesChanged={() => void loadCatalog()}
            onNavigate={handleNavigate}
          />
        )}

        {route.page === 'legal' && <LegalView initialSection={route.section} />}
      </main>

      <footer className="border-t border-slate-200 dark:border-white/10 py-6 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-[#9AA3B2]">
          <p>NEXUS ARCADE — Plataforma HTML5 y Motor de Creación Integrado</p>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => handleNavigate({ page: 'legal', section: 'terms' })}
              className="hover:text-slate-900 dark:hover:text-[#F5F7FF]"
            >
              Términos
            </button>
            <button
              type="button"
              onClick={() => handleNavigate({ page: 'legal', section: 'privacy' })}
              className="hover:text-slate-900 dark:hover:text-[#F5F7FF]"
            >
              Privacidad
            </button>
            <button
              type="button"
              onClick={() => handleNavigate({ page: 'legal', section: 'dmca' })}
              className="hover:text-slate-900 dark:hover:text-[#F5F7FF]"
            >
              DMCA
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <NexusPortalShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
