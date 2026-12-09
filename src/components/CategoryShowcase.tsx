import { Building2, Cpu, Flag, Flame, Globe, Sparkles } from 'lucide-react';
import React from 'react';
import { GAME_CATEGORIES, GameCategory, GameRecord } from '../types/arcade';

interface CategoryShowcaseProps {
  games: GameRecord[];
  activeCategory: GameCategory | 'Todos';
  onSelectCategory: (category: GameCategory | 'Todos') => void;
}

const CATEGORY_META: Record<
  GameCategory,
  {
    subtitle: string;
    accent: string;
    gradient: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  Arcade: {
    subtitle: 'Reflejos y puntuaciones',
    accent: '#7C5CFF',
    gradient: 'from-[#7C5CFF]/20 via-[#7C5CFF]/5 to-transparent',
    Icon: Sparkles,
  },
  Puzzle: {
    subtitle: 'Lógica y circuitos',
    accent: '#22D3EE',
    gradient: 'from-[#22D3EE]/20 via-[#22D3EE]/5 to-transparent',
    Icon: Cpu,
  },
  Tycoon: {
    subtitle: 'Gestión y expansión',
    accent: '#A3E635',
    gradient: 'from-[#A3E635]/20 via-[#A3E635]/5 to-transparent',
    Icon: Building2,
  },
  Acción: {
    subtitle: 'Combate y arenas',
    accent: '#FB7185',
    gradient: 'from-[#FB7185]/20 via-[#FB7185]/5 to-transparent',
    Icon: Flame,
  },
  Carreras: {
    subtitle: 'Velocidad orbital',
    accent: '#38BDF8',
    gradient: 'from-[#38BDF8]/20 via-[#38BDF8]/5 to-transparent',
    Icon: Flag,
  },
  '.io': {
    subtitle: 'Territorio multijugador',
    accent: '#C084FC',
    gradient: 'from-[#C084FC]/20 via-[#C084FC]/5 to-transparent',
    Icon: Globe,
  },
};

export function CategoryShowcase({
  games,
  activeCategory,
  onSelectCategory,
}: CategoryShowcaseProps) {
  return (
    <section aria-labelledby="categories-showcase-title" className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2
            id="categories-showcase-title"
            className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-[#F5F7FF]"
          >
            Explorar por género
          </h2>
          <p className="text-xs text-slate-600 dark:text-[#9AA3B2]">
            Selecciona una categoría para filtrar los títulos publicados en tiempo real.
          </p>
        </div>

        {activeCategory !== 'Todos' && (
          <button
            type="button"
            onClick={() => onSelectCategory('Todos')}
            className="text-xs font-semibold text-[#7C5CFF] dark:text-[#22D3EE] hover:underline whitespace-nowrap"
          >
            Ver todas ({games.length})
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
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
              className={`group relative overflow-hidden rounded-2xl p-4 text-left border transition-all duration-200 ${
                selected
                  ? 'border-[#7C5CFF] bg-[#7C5CFF]/10 dark:bg-[#171729] shadow-[0_0_24px_-6px_rgba(124,92,255,0.55)]'
                  : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#12121C] hover:border-[#7C5CFF]/60 hover:-translate-y-0.5'
              }`}
            >
              <div
                className={`absolute inset-0 bg-gradient-to-br ${meta.gradient} opacity-60 group-hover:opacity-100 transition-opacity pointer-events-none`}
              />
              <div className="relative space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center bg-slate-100 dark:bg-[#0A0A12] border border-slate-200 dark:border-white/10"
                    style={{ color: meta.accent }}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-mono-tabular font-semibold text-slate-500 dark:text-[#9AA3B2]">
                    {count}
                  </span>
                </div>

                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-[#F5F7FF] truncate">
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
    </section>
  );
}
