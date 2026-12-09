import React from 'react';

const COLORS = ['#7C5CFF', '#22D3EE', '#A3E635', '#FB7185', '#F5F7FF'];

export function ConfettiBurst({ triggerKey }: { triggerKey: number }) {
  if (triggerKey <= 0) return null;

  const particles = Array.from({ length: 14 }, (_, i) => {
    const angle = (i / 14) * Math.PI * 2;
    const dist = 28 + (i % 3) * 16;
    const tx = `${Math.round(Math.cos(angle) * dist)}px`;
    const ty = `${Math.round(Math.sin(angle) * dist - 14)}px`;
    return {
      id: `${triggerKey}-${i}`,
      color: COLORS[i % COLORS.length],
      tx,
      ty,
    };
  });

  return (
    <span aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      <span className="sr-only" />
      <span
        key={triggerKey}
        className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
      >
        {particles.map((p) => (
          <span
            key={p.id}
            className="confetti-particle absolute block w-2 h-2 rounded-xs"
            style={
              {
                backgroundColor: p.color,
                '--tx': p.tx,
                '--ty': p.ty,
              } as React.CSSProperties
            }
          />
        ))}
      </span>
    </span>
  );
}
