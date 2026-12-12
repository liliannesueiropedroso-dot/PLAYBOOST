import { Gamepad2, LogIn, LogOut, Menu, Moon, Search, Sun, User, Volume2, VolumeX } from 'lucide-react';
import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { AppRoute } from '../types/arcade';

interface NavbarProps {
  route: AppRoute;
  darkMode: boolean;
  muted: boolean;
  onToggleTheme: () => void;
  onToggleMute: () => void;
  onOpenMobileSidebar: () => void;
  onNavigate: (next: AppRoute) => void;
}

export function Navbar({
  route,
  darkMode,
  muted,
  onToggleTheme,
  onToggleMute,
  onOpenMobileSidebar,
  onNavigate,
}: NavbarProps) {
  const { account, signingIn, signInWithGoogle, signOutUser } = useAuth();
  const [searchValue, setSearchValue] = useState(route.page === 'explore' ? route.query || '' : '');

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onNavigate({
      page: 'explore',
      category: route.page === 'explore' && route.category ? route.category : 'Todos',
      query: searchValue.trim(),
    });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E6ECF5] dark:border-white/10 bg-white/95 dark:bg-[#0D0E17]/95 backdrop-blur-md">
      <div className="h-16 px-4 sm:px-6 flex items-center justify-between gap-3 sm:gap-4">
        {/* Left: Mobile Sidebar Toggle + Mobile Brand */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            aria-label="Abrir menú"
            onClick={onOpenMobileSidebar}
            className="lg:hidden p-2 rounded-xl border border-[#E6ECF5] dark:border-white/10 text-[#0F172A] dark:text-[#F5F7FF] hover:border-[#FF5A36]"
          >
            <Menu className="w-5 h-5" />
          </button>

          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'home' });
            }}
            className="lg:hidden inline-flex items-center gap-2 text-base font-extrabold tracking-tight text-[#0F172A] dark:text-[#F5F7FF] whitespace-nowrap shrink-0 font-display"
          >
            <svg width="26" height="26" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <rect x="2" y="2" width="28" height="28" rx="9" fill="#FF5A36" />
              <path d="M12.5 10.5L22 16L12.5 21.5V10.5Z" fill="#FFFFFF" />
            </svg>
            <span>
              PLAY<span className="text-[#FF5A36]">BOOST</span>
            </span>
          </a>
        </div>

        {/* Center: Desktop/Tablet Search */}
        <form onSubmit={handleSearchSubmit} className="hidden sm:block flex-1 max-w-xl min-w-0">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 dark:text-[#9AA3B2] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="topbar-search" className="sr-only">
              Buscar juegos o creadores
            </label>
            <input
              id="topbar-search"
              type="search"
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              placeholder="Buscar juegos HTML5, estudios o etiquetas..."
              className="w-full pl-10 pr-20 py-2 rounded-xl bg-[#F6F8FC] dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 text-sm text-[#0F172A] dark:text-[#F5F7FF] placeholder:text-slate-400 dark:placeholder:text-[#9AA3B2] focus:outline-none focus:border-[#FF5A36]"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3 py-1 rounded-lg bg-[#0F172A] dark:bg-white/10 text-white text-xs font-semibold hover:bg-[#FF5A36] transition-colors whitespace-nowrap"
            >
              Buscar
            </button>
          </div>
        </form>

        {/* Right: Sound, Theme, Studio CTA & Auth */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Activar efectos de sonido' : 'Silenciar efectos de sonido'}
            title={muted ? 'Sonido silenciado' : 'Sonido activo'}
            className="hidden sm:inline-flex items-center justify-center p-2 rounded-xl bg-[#F6F8FC] dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 text-slate-600 dark:text-[#9AA3B2] hover:text-[#0F172A] dark:hover:text-white transition-colors"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-[#00C2FF]" />}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={darkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            title={darkMode ? 'Modo claro' : 'Modo oscuro'}
            className="inline-flex items-center justify-center p-2 rounded-xl bg-[#F6F8FC] dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 text-slate-600 dark:text-[#9AA3B2] hover:text-[#0F172A] dark:hover:text-white transition-colors"
          >
            {darkMode ? <Sun className="w-4 h-4 text-[#F59E0B]" /> : <Moon className="w-4 h-4 text-[#7C5CFF]" />}
          </button>

          <button
            type="button"
            onClick={() => onNavigate({ page: 'studio' })}
            className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl playboost-cta-gradient text-white text-xs font-bold shadow-xs shadow-[#FF5A36]/25 whitespace-nowrap shrink-0"
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            <span>Crear juego</span>
          </button>

          {account ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onNavigate({ page: 'developer', developerId: account.uid })}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#F6F8FC] dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 text-xs font-bold text-[#0F172A] dark:text-[#F5F7FF] hover:border-[#FF5A36] transition-colors whitespace-nowrap shrink-0"
              >
                {account.avatarUrl ? (
                  <img
                    src={account.avatarUrl}
                    alt={account.username}
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-full object-cover"
                  />
                ) : (
                  <User className="w-4 h-4 text-[#00C2FF]" />
                )}
                <span className="hidden sm:inline max-w-[110px] truncate">{account.username}</span>
              </button>
              <button
                type="button"
                aria-label="Cerrar sesión"
                onClick={() => void signOutUser()}
                className="p-2 rounded-xl border border-[#E6ECF5] dark:border-white/10 text-slate-500 hover:text-[#FF5A36] transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void signInWithGoogle()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F172A] dark:bg-[#7C5CFF] text-white text-xs font-bold hover:opacity-90 disabled:opacity-60 transition-opacity whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{signingIn ? 'Conectando...' : 'Acceder con Google'}</span>
              <span className="sm:hidden">{signingIn ? '...' : 'Entrar'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Search Row */}
      <form onSubmit={handleSearchSubmit} className="sm:hidden px-4 pb-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 dark:text-[#9AA3B2] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <label htmlFor="mobile-topbar-search" className="sr-only">
            Buscar juegos o creadores
          </label>
          <input
            id="mobile-topbar-search"
            type="search"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder="Buscar juegos HTML5, estudios..."
            className="w-full pl-10 pr-20 py-2 rounded-xl bg-[#F6F8FC] dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 text-sm text-[#0F172A] dark:text-[#F5F7FF] placeholder:text-slate-400 dark:placeholder:text-[#9AA3B2] focus:outline-none focus:border-[#FF5A36]"
          />
          <button
            type="submit"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3 py-1 rounded-lg bg-[#0F172A] dark:bg-white/10 text-white text-xs font-semibold hover:bg-[#FF5A36] transition-colors whitespace-nowrap"
          >
            Buscar
          </button>
        </div>
      </form>
    </header>
  );
}
