import { Cpu, Gauge, RotateCcw, SlidersHorizontal, Smartphone, X } from 'lucide-react';
import React from 'react';
import { GAME_CATEGORIES, GameCategory, GameOrientation, GameRecord } from '../types/arcade';
import { SortOption } from '../utils/catalog';

export interface CatalogFilterState {
  category: GameCategory | 'Todos';
  sort: SortOption;
  madeWithNexus: boolean;
  fpsVerified: boolean;
  orientation: GameOrientation | 'all';
}

interface RightFilterDrawerProps {
  open: boolean;
  onClose: () => void;
  games: GameRecord[];
  filters: CatalogFilterState;
  onChange: (next: CatalogFilterState) => void;
  onReset: () => void;
}

export function RightFilterDrawer({
  open,
  onClose,
  games,
  filters,
  onChange,
  onReset,
}: RightFilterDrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Panel de filtros y categorías">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative w-80 max-w-[90vw] h-full bg-white dark:bg-[#12121C] border-l border-[#E6ECF5] dark:border-white/10 shadow-2xl z-10 flex flex-col">
        <div className="px-5 py-4 border-b border-[#E6ECF5] dark:border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#FF5A36]" />
            <h2 className="text-base font-extrabold text-[#0F172A] dark:text-[#F5F7FF]">
              Categorías y Filtros
            </h2>
          </div>
          <button
            type="button"
            aria-label="Cerrar panel de filtros"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Categories */}
          <div className="space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-[#9AA3B2]">
              Género
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChange({ ...filters, category: 'Todos' })}
                className={`px-3 py-2 rounded-xl text-xs font-semibold text-left border transition-colors flex items-center justify-between ${
                  filters.category === 'Todos'
                    ? 'border-[#FF5A36] bg-[#FF5A36]/10 text-[#FF5A36]'
                    : 'border-[#E6ECF5] dark:border-white/10 text-slate-700 dark:text-[#9AA3B2] hover:border-[#FF5A36]/40'
                }`}
              >
                <span>Todos</span>
                <span className="font-mono-tabular text-[11px]">{games.length}</span>
              </button>
              {GAME_CATEGORIES.map((cat) => {
                const count = games.filter((g) => g.category === cat).length;
                const active = filters.category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => onChange({ ...filters, category: active ? 'Todos' : cat })}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold text-left border transition-colors flex items-center justify-between ${
                      active
                        ? 'border-[#FF5A36] bg-[#FF5A36]/10 text-[#FF5A36]'
                        : 'border-[#E6ECF5] dark:border-white/10 text-slate-700 dark:text-[#9AA3B2] hover:border-[#FF5A36]/40'
                    }`}
                  >
                    <span>{cat}</span>
                    <span className="font-mono-tabular text-[11px]">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sort */}
          <div className="space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-[#9AA3B2]">
              Ordenar por
            </p>
            <div className="space-y-1.5">
              {[
                { id: 'trending', label: 'Tendencia actual' },
                { id: 'rating', label: 'Mejor valorados' },
                { id: 'plays', label: 'Más jugados' },
                { id: 'newest', label: 'Estrenos recientes' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChange({ ...filters, sort: opt.id as SortOption })}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-semibold text-left border transition-colors ${
                    filters.sort === opt.id
                      ? 'border-[#00C2FF] bg-[#00C2FF]/10 text-[#0F172A] dark:text-white'
                      : 'border-[#E6ECF5] dark:border-white/10 text-slate-600 dark:text-[#9AA3B2]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Technology & Badges */}
          <div className="space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-[#9AA3B2]">
              Tecnología y Calidad
            </p>
            <div className="space-y-2">
              <button
                type="button"
                aria-pressed={filters.madeWithNexus}
                onClick={() => onChange({ ...filters, madeWithNexus: !filters.madeWithNexus })}
                className={`w-full px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between transition-colors ${
                  filters.madeWithNexus
                    ? 'border-[#7C5CFF] bg-[#7C5CFF]/10 text-[#7C5CFF] dark:text-white'
                    : 'border-[#E6ECF5] dark:border-white/10 text-slate-700 dark:text-[#9AA3B2]'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Cpu className="w-4 h-4" />
                  <span>Hecho con Nexus Engine</span>
                </span>
                <span>{filters.madeWithNexus ? 'Activo' : 'Todos'}</span>
              </button>

              <button
                type="button"
                aria-pressed={filters.fpsVerified}
                onClick={() => onChange({ ...filters, fpsVerified: !filters.fpsVerified })}
                className={`w-full px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between transition-colors ${
                  filters.fpsVerified
                    ? 'border-[#10B981] bg-[#10B981]/10 text-[#10B981]'
                    : 'border-[#E6ECF5] dark:border-white/10 text-slate-700 dark:text-[#9AA3B2]'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Gauge className="w-4 h-4" />
                  <span>60 FPS Verificados</span>
                </span>
                <span>{filters.fpsVerified ? 'Activo' : 'Todos'}</span>
              </button>
            </div>
          </div>

          {/* Orientation */}
          <div className="space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-[#9AA3B2]">
              Orientación de pantalla
            </p>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'all', label: 'Cualquiera' },
                { id: 'landscape', label: 'Horizontal' },
                { id: 'portrait', label: 'Vertical' },
                { id: 'any', label: 'Adaptable' },
              ].map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => onChange({ ...filters, orientation: o.id as CatalogFilterState['orientation'] })}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                    filters.orientation === o.id
                      ? 'border-[#FF5A36] bg-[#FF5A36]/10 text-[#FF5A36]'
                      : 'border-[#E6ECF5] dark:border-white/10 text-slate-600 dark:text-[#9AA3B2]'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5 shrink-0" />
                  <span>{o.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-[#E6ECF5] dark:border-white/10 flex items-center gap-2">
          <button
            type="button"
            onClick={onReset}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-[#E6ECF5] dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-[#F5F7FF] hover:border-[#FF5A36]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Limpiar</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl playboost-cta-gradient text-white text-xs font-bold"
          >
            Aplicar
          </button>
        </div>
      </aside>
    </div>
  );
}
