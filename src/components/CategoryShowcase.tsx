import {
  Box,
  Building2,
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  Dices,
  Flag,
  Flame,
  Gamepad2,
  Ghost,
  Globe,
  Layers,
  Music,
  Puzzle,
  Shield,
  Sparkles,
  Trophy,
  Users,
  Wrench,
} from 'lucide-react';
import React, { useState } from 'react';
import { GAME_CATEGORIES, GameCategory, GameRecord } from '../types/arcade';

interface CategoryShowcaseProps {
  games: GameRecord[];
  activeCategory: GameCategory | 'Todos';
  onSelectCategory: (category: GameCategory | 'Todos') => void;
  defaultExpanded?: boolean;
}

const CATEGORY_META: Record<
  GameCategory,
  {
    subtitle: string;
    accent: string;
    bgTint: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  Arcade: {
    subtitle: 'Reflejos y récords',
    accent: '#FF5A36',
    bgTint: 'bg-[#FF5A36]/10',
    Icon: Sparkles,
  },
  Acción: {
    subtitle: 'Combate y adrenalina',
    accent: '#F43F5E',
    bgTint: 'bg-[#F43F5E]/10',
    Icon: Flame,
  },
  Aventura: {
    subtitle: 'Exploración e historia',
    accent: '#F59E0B',
    bgTint: 'bg-[#F59E0B]/10',
    Icon: Compass,
  },
  Plataformas: {
    subtitle: 'Saltos y niveles',
    accent: '#EC4899',
    bgTint: 'bg-[#EC4899]/10',
    Icon: Layers,
  },
  Disparos: {
    subtitle: 'Shooters 2D y 3D',
    accent: '#EF4444',
    bgTint: 'bg-[#EF4444]/10',
    Icon: Crosshair,
  },
  Carreras: {
    subtitle: 'Velocidad y drift',
    accent: '#0EA5E9',
    bgTint: 'bg-[#0EA5E9]/10',
    Icon: Flag,
  },
  Deportes: {
    subtitle: 'Fútbol, pista y más',
    accent: '#22C55E',
    bgTint: 'bg-[#22C55E]/10',
    Icon: Trophy,
  },
  Puzzle: {
    subtitle: 'Lógica y acertijos',
    accent: '#00C2FF',
    bgTint: 'bg-[#00C2FF]/10',
    Icon: Puzzle,
  },
  Estrategia: {
    subtitle: 'Táctica y defensa',
    accent: '#6366F1',
    bgTint: 'bg-[#6366F1]/10',
    Icon: Shield,
  },
  Tycoon: {
    subtitle: 'Gestión y expansión',
    accent: '#10B981',
    bgTint: 'bg-[#10B981]/10',
    Icon: Building2,
  },
  Simulación: {
    subtitle: 'Física y simuladores',
    accent: '#14B8A6',
    bgTint: 'bg-[#14B8A6]/10',
    Icon: Wrench,
  },
  '3D / Voxel': {
    subtitle: 'Mundos WebGL',
    accent: '#8B5CF6',
    bgTint: 'bg-[#8B5CF6]/10',
    Icon: Box,
  },
  '2 Jugadores': {
    subtitle: 'Co-op y versus',
    accent: '#2563EB',
    bgTint: 'bg-[#2563EB]/10',
    Icon: Users,
  },
  Terror: {
    subtitle: 'Suspenso y escape',
    accent: '#DC2626',
    bgTint: 'bg-[#DC2626]/10',
    Icon: Ghost,
  },
  Ritmo: {
    subtitle: 'Música y precisión',
    accent: '#D946EF',
    bgTint: 'bg-[#D946EF]/10',
    Icon: Music,
  },
  'Cartas y Mesa': {
    subtitle: 'Tablero y mazos',
    accent: '#EA580C',
    bgTint: 'bg-[#EA580C]/10',
    Icon: Dices,
  },
  Casual: {
    subtitle: 'Partidas rápidas',
    accent: '#06B6D4',
    bgTint: 'bg-[#06B6D4]/10',
    Icon: Gamepad2,
  },
  '.io': {
    subtitle: 'Arenas multijugador',
    accent: '#7C5CFF',
    bgTint: 'bg-[#7C5CFF]/10',
    Icon: Globe,
  },
};

export function CategoryShowcase({
  games,
  activeCategory,
  onSelectCategory,
  defaultExpanded = false,
}: CategoryShowcaseProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <section
      aria-labelledby="categories-showcase-title"
      className="rounded-2xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2
              id="categories-showcase-title"
              className="text-base sm:text-lg font-extrabold text-[#0F172A] dark:text-[#F5F7FF]"
            >
              Explorar por categoría y formato
            </h2>
            {activeCategory !== 'Todos' && (
              <span className="px-2 py-0.5 rounded-lg bg-[#FF5A36]/10 text-[#FF5A36] text-xs font-bold">
                {activeCategory}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600 dark:text-[#9AA3B2]">
            {expanded
              ? 'Selecciona un género o formato para filtrar el catálogo en vivo.'
              : `${GAME_CATEGORIES.length} géneros y formatos disponibles sin quitar espacio al catálogo.`}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeCategory !== 'Todos' && (
            <button
              type="button"
              onClick={() => onSelectCategory('Todos')}
              className="text-xs font-bold text-[#FF5A36] hover:underline whitespace-nowrap px-2 py-1"
            >
              Ver todos ({games.length})
            </button>
          )}
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls="category-showcase-grid"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F6F8FC] dark:bg-white/5 border border-[#E6ECF5] dark:border-white/15 text-xs font-bold text-[#0F172A] dark:text-[#F5F7FF] hover:border-[#FF5A36] transition-colors whitespace-nowrap"
          >
            <span>{expanded ? 'Ocultar categorías' : 'Mostrar categorías'}</span>
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {expanded && (
        <div
          id="category-showcase-grid"
          className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 pt-1"
        >
          {GAME_CATEGORIES.map((cat) => {
            const meta = CATEGORY_META[cat];
            const Icon = meta.Icon;
            const count = games.filter((g) => g.category === cat).length;
            const selected = activeCategory === cat;

            return (
              <button
                key={cat}
                type="button"
                onClick={() => onSelectCategory(selected ? 'Todos' : cat)}
                className={`group rounded-2xl p-3.5 text-left border transition-all duration-200 ${
                  selected
                    ? 'border-[#FF5A36] bg-[#FF5A36]/5 dark:bg-[#171729] shadow-sm shadow-[#FF5A36]/20'
                    : 'border-[#E6ECF5] dark:border-white/10 bg-[#F6F8FC]/60 dark:bg-[#0A0A12]/60 hover:border-[#FF5A36]/60 hover:-translate-y-0.5'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center ${meta.bgTint}`}
                      style={{ color: meta.accent }}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-mono-tabular font-bold text-slate-500 dark:text-[#9AA3B2] px-2 py-0.5 rounded-lg bg-white dark:bg-white/5">
                      {count}
                    </span>
                  </div>

                  <div>
                    <p className="text-sm font-extrabold text-[#0F172A] dark:text-[#F5F7FF] truncate">
                      {cat}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-[#9AA3B2] truncate">
                      {meta.subtitle}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
