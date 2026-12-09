import { LogIn, LogOut, Menu, User, X } from 'lucide-react';
import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { AppRoute } from '../types/arcade';

interface NavbarProps {
  route: AppRoute;
  onNavigate: (next: AppRoute) => void;
}

export function Navbar({ route, onNavigate }: NavbarProps) {
  const { account, signingIn, signInWithGoogle, signOutUser } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { label: string; target: AppRoute; active: boolean }[] = [
    { label: 'Inicio', target: { page: 'home' }, active: route.page === 'home' },
    { label: 'Explorar', target: { page: 'explore', category: 'Todos' }, active: route.page === 'explore' },
    { label: 'Studio', target: { page: 'studio' }, active: route.page === 'studio' },
    { label: 'Developers', target: { page: 'dev-console' }, active: route.page === 'dev-console' },
    ...(account?.isAdmin
      ? [{ label: 'Admin', target: { page: 'admin' } as AppRoute, active: route.page === 'admin' }]
      : []),
  ];

  const handleNav = (target: AppRoute) => {
    onNavigate(target);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-white/10 bg-[#F6F7FB]/95 dark:bg-[#0A0A12]/95 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleNav({ page: 'home' });
          }}
          className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900 dark:text-[#F5F7FF] whitespace-nowrap shrink-0 font-display focus-visible:outline-2 focus-visible:outline-[#7C5CFF] rounded-md"
        >
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <defs>
              <linearGradient id="nxLogo" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#7C5CFF" />
                <stop offset="100%" stopColor="#22D3EE" />
              </linearGradient>
            </defs>
            <rect x="2" y="2" width="20" height="20" rx="6" fill="url(#nxLogo)" />
            <path
              d="M8 16V8L16 16V8"
              stroke="#0A0A12"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>NEXUS ARCADE</span>
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav aria-label="Navegación principal" className="hidden md:flex items-center gap-7">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleNav(item.target)}
              className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 focus-visible:outline-2 focus-visible:outline-[#7C5CFF] ${
                item.active
                  ? 'text-slate-900 dark:text-[#F5F7FF] border-[#7C5CFF]'
                  : 'text-slate-600 dark:text-[#9AA3B2] border-transparent hover:text-slate-900 dark:hover:text-[#F5F7FF]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {account ? (
            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleNav({ page: 'developer', developerId: account.uid })}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-200/80 dark:bg-[#12121C] border border-slate-300 dark:border-white/10 text-xs font-semibold text-slate-900 dark:text-[#F5F7FF] hover:border-[#7C5CFF] transition-colors whitespace-nowrap shrink-0"
              >
                {account.avatarUrl ? (
                  <img
                    src={account.avatarUrl}
                    alt={account.username}
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-full object-cover"
                  />
                ) : (
                  <User className="w-4 h-4 text-[#22D3EE]" />
                )}
                <span className="max-w-[120px] truncate">{account.username}</span>
              </button>
              <button
                type="button"
                aria-label="Cerrar sesión"
                onClick={() => void signOutUser()}
                className="p-2 rounded-xl border border-slate-300 dark:border-white/10 text-slate-600 dark:text-[#9AA3B2] hover:text-slate-900 dark:hover:text-[#F5F7FF] hover:border-slate-400 dark:hover:border-white/25 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void signInWithGoogle()}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#7C5CFF] text-white text-xs font-semibold hover:bg-[#6A48EE] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#22D3EE]"
            >
              <LogIn className="w-4 h-4" />
              <span>{signingIn ? 'Conectando...' : 'Acceder con Google'}</span>
            </button>
          )}

          <button
            type="button"
            aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden p-2 rounded-xl border border-slate-300 dark:border-white/10 text-slate-700 dark:text-[#F5F7FF]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 dark:border-white/10 bg-[#F6F7FB] dark:bg-[#0A0A12] px-4 py-4 space-y-2">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleNav(item.target)}
              className={`w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                item.active
                  ? 'bg-[#7C5CFF]/15 text-[#7C5CFF] dark:text-[#F5F7FF]'
                  : 'text-slate-700 dark:text-[#9AA3B2] hover:bg-slate-200/60 dark:hover:bg-[#12121C]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <div className="pt-2 border-t border-slate-200 dark:border-white/10">
            {account ? (
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleNav({ page: 'developer', developerId: account.uid })}
                  className="text-sm font-semibold text-slate-900 dark:text-[#F5F7FF] truncate"
                >
                  {account.username}
                </button>
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-white/15 text-xs font-medium"
                >
                  Salir
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="w-full py-2.5 rounded-xl bg-[#7C5CFF] text-white text-sm font-semibold"
              >
                Acceder con Google
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
