import {
  Box,
  Building2,
  Compass,
  Crosshair,
  Dices,
  Flag,
  Flame,
  Gamepad2,
  Ghost,
  Globe,
  Home,
  Layers,
  LayoutDashboard,
  Music,
  Puzzle,
  Shield,
  ShieldCheck,
  Sparkles,
  Trophy,
  UploadCloud,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import React from 'react';
import { useAuth } from '../context/AuthContext';
import { AppRoute, GAME_CATEGORIES, GameCategory } from '../types/arcade';

interface SidebarProps {
  route: AppRoute;
  onNavigate: (next: AppRoute) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const CAT_ICONS: Record<GameCategory, React.ComponentType<{ className?: string }>> = {
  Arcade: Sparkles,
  Acción: Flame,
  Aventura: Compass,
  Plataformas: Layers,
  Disparos: Crosshair,
  Carreras: Flag,
  Deportes: Trophy,
  Puzzle: Puzzle,
  Estrategia: Shield,
  Tycoon: Building2,
  Simulación: Wrench,
  '3D / Voxel': Box,
  '2 Jugadores': Users,
  Terror: Ghost,
  Ritmo: Music,
  'Cartas y Mesa': Dices,
  Casual: Gamepad2,
  '.io': Globe,
};

export function Sidebar({ route, onNavigate, mobileOpen, onCloseMobile }: SidebarProps) {
  const { account } = useAuth();

  const handleNav = (target: AppRoute) => {
    onNavigate(target);
    onCloseMobile();
  };

  const navSection = (
    <div className="flex flex-col h-full justify-between p-4 gap-6 overflow-y-auto">
      <div className="space-y-6">
        {/* Brand Lockup */}
        <div className="flex items-center justify-between gap-2 px-2">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              handleNav({ page: 'home' });
            }}
            className="inline-flex items-center gap-2.5 text-xl font-extrabold tracking-tight text-[#0F172A] dark:text-[#F5F7FF] whitespace-nowrap shrink-0 font-display"
          >
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true" className="shrink-0">
              <defs>
                <linearGradient id="pbLogo" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FF5A36" />
                  <stop offset="100%" stopColor="#FF8A2B" />
                </linearGradient>
              </defs>
              <rect x="2" y="2" width="28" height="28" rx="9" fill="url(#pbLogo)" />
              <path
                d="M12.5 10.5L22 16L12.5 21.5V10.5Z"
                fill="#FFFFFF"
              />
            </svg>
            <span>
              PLAY<span className="text-[#FF5A36]">BOOST</span>
            </span>
          </a>
          <button
            type="button"
            aria-label="Cerrar menú lateral"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Links */}
        <nav aria-label="Navegación principal" className="space-y-1">
          <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-[#9AA3B2] mb-2">
            Descubrir
          </p>
          {[
            { label: 'Inicio', target: { page: 'home' } as AppRoute, active: route.page === 'home', Icon: Home },
            {
              label: 'Explorar',
              target: { page: 'explore', category: 'Todos' } as AppRoute,
              active: route.page === 'explore' && (!route.category || route.category === 'Todos'),
              Icon: Compass,
            },
            {
              label: 'Rankings',
              target: { page: 'leaderboards' } as AppRoute,
              active: route.page === 'leaderboards',
              Icon: Trophy,
            },
          ].map(({ label, target, active, Icon }) => (
            <button
              key={label}
              type="button"
              onClick={() => handleNav(target)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all whitespace-nowrap ${
                active
                  ? 'playboost-cta-gradient text-white shadow-sm shadow-[#FF5A36]/25'
                  : 'text-slate-700 dark:text-[#9AA3B2] hover:bg-slate-100 dark:hover:bg-white/5 hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        {/* Creators & Studio */}
        <div className="space-y-1">
          <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-[#9AA3B2] mb-2">
            Creadores
          </p>
          <button
            type="button"
            onClick={() => handleNav({ page: 'studio' })}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all whitespace-nowrap ${
              route.page === 'studio'
                ? 'bg-[#7C5CFF] text-white shadow-sm shadow-[#7C5CFF]/30'
                : 'text-slate-700 dark:text-[#9AA3B2] hover:bg-slate-100 dark:hover:bg-white/5 hover:text-[#0F172A] dark:hover:text-white'
            }`}
          >
            <Gamepad2 className="w-4 h-4 shrink-0 text-[#00C2FF]" />
            <span>Nexus Studio</span>
          </button>
          <button
            type="button"
            onClick={() => handleNav({ page: 'dev-console' })}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all whitespace-nowrap ${
              route.page === 'dev-console'
                ? 'bg-[#0F172A] text-white dark:bg-white/15'
                : 'text-slate-700 dark:text-[#9AA3B2] hover:bg-slate-100 dark:hover:bg-white/5 hover:text-[#0F172A] dark:hover:text-white'
            }`}
          >
            <UploadCloud className="w-4 h-4 shrink-0 text-[#FF5A36]" />
            <span>Panel Developer</span>
          </button>
          {account?.isAdmin && (
            <button
              type="button"
              onClick={() => handleNav({ page: 'admin' })}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all whitespace-nowrap ${
                route.page === 'admin'
                  ? 'bg-[#7C5CFF] text-white'
                  : 'text-slate-700 dark:text-[#9AA3B2] hover:bg-slate-100 dark:hover:bg-white/5'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0 text-[#10B981]" />
              <span>Moderación Admin</span>
            </button>
          )}
        </div>

        {/* Categories */}
        <div className="space-y-1">
          <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-[#9AA3B2] mb-2">
            Categorías
          </p>
          {GAME_CATEGORIES.map((cat) => {
            const Icon = CAT_ICONS[cat];
            const active = route.page === 'explore' && route.category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => handleNav({ page: 'explore', category: cat })}
                className={`w-full flex items-center gap-3 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#FF5A36]/10 text-[#FF5A36] dark:bg-white/10 dark:text-white'
                    : 'text-slate-600 dark:text-[#9AA3B2] hover:bg-slate-100 dark:hover:bg-white/5 hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{cat}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Engine CTA Card */}
      <div className="rounded-2xl bg-[#F6F8FC] dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-3.5 space-y-2">
        <div className="flex items-center gap-2 text-xs font-bold text-[#0F172A] dark:text-[#F5F7FF]">
          <LayoutDashboard className="w-4 h-4 text-[#7C5CFF]" />
          <span>Nexus Engine 1.2</span>
        </div>
        <p className="text-[11px] text-slate-500 dark:text-[#9AA3B2] leading-relaxed">
          Crea juegos 2D/3D visuales en el navegador y compílalos directo a Playboost.
        </p>
        <button
          type="button"
          onClick={() => handleNav({ page: 'studio' })}
          className="w-full py-2 rounded-xl bg-white dark:bg-[#0A0A12] border border-[#E6ECF5] dark:border-white/15 text-xs font-bold text-[#0F172A] dark:text-white hover:border-[#FF5A36] transition-colors"
        >
          Abrir Studio
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col sticky top-0 h-screen bg-white dark:bg-[#0D0E17] border-r border-[#E6ECF5] dark:border-white/10 z-30">
        {navSection}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[82vw] h-full bg-white dark:bg-[#0D0E17] border-r border-[#E6ECF5] dark:border-white/10 z-10 shadow-2xl">
            {navSection}
          </aside>
        </div>
      )}
    </>
  );
}
