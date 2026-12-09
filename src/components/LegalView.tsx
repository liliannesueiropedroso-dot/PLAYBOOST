import React, { useState } from 'react';
import { REVENUE_SHARE } from '../config/featureFlags';

export function LegalView({ initialSection = 'terms' }: { initialSection?: 'terms' | 'privacy' | 'dmca' }) {
  const [section, setSection] = useState<'terms' | 'privacy' | 'dmca'>(initialSection);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-[#F5F7FF]">
          Marco Legal y Cumplimiento
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#9AA3B2]">
          Condiciones de uso de NEXUS ARCADE, privacidad GDPR y acuerdos de publicación para desarrolladores.
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Documentos legales"
        className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#12121C] border border-slate-200 dark:border-white/10 w-fit"
      >
        {[
          { id: 'terms' as const, label: 'Términos y Developers' },
          { id: 'privacy' as const, label: 'Privacidad y GDPR' },
          { id: 'dmca' as const, label: 'DMCA y Seguridad' },
        ].map((item) => (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={section === item.id}
            onClick={() => setSection(item.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              section === item.id ? 'bg-[#7C5CFF] text-white' : 'text-slate-600 dark:text-[#9AA3B2]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <article className="rounded-2xl bg-white dark:bg-[#12121C] border border-slate-200 dark:border-white/10 p-6 sm:p-8 space-y-4 text-sm text-slate-700 dark:text-[#CBD5E1] leading-relaxed">
        {section === 'terms' && (
          <>
            <h2 className="text-lg font-bold text-slate-900 dark:text-[#F5F7FF]">
              Términos de Servicio y Acuerdo para Desarrolladores
            </h2>
            <p>
              Todo juego publicado en NEXUS ARCADE debe ser obra original del estudio o contar con licencia comercial expresa para su distribución HTML5 en navegador. No se permite subir builds redistribuidos de portales externos sin autorización.
            </p>
            <p>
              Cuando se habilite la Fase 2 de monetización mediante NexusPortal SDK, el reparto neto estándar será de{' '}
              <strong className="text-slate-900 dark:text-[#F5F7FF]">
                {REVENUE_SHARE.developerPercent}% para el desarrollador y {REVENUE_SHARE.platformPercent}% para la plataforma
              </strong>
              , sujeto a verificación fiscal KYC y tráfico válido sin fraude.
            </p>
          </>
        )}

        {section === 'privacy' && (
          <>
            <h2 className="text-lg font-bold text-slate-900 dark:text-[#F5F7FF]">
              Política de Privacidad, Cookies y GDPR
            </h2>
            <p>
              Los datos privados de cuenta (correo electrónico y preferencias de consentimiento) se almacenan en colecciones privadas aisladas en Firestore accesibles únicamente por el titular y administradores verificados.
            </p>
            <p>
              Los juegos se ejecutan dentro de un iframe con atributo <code className="font-mono-tabular text-[#22D3EE]">sandbox</code> estricto sin acceso a cookies ni almacenamiento de sesión del dominio principal.
            </p>
          </>
        )}

        {section === 'dmca' && (
          <>
            <h2 className="text-lg font-bold text-slate-900 dark:text-[#F5F7FF]">
              DMCA, Moderación y Retiro de Contenido
            </h2>
            <p>
              Cada envío pasa por análisis estático de código y revisión humana antes de su publicación. Cualquier juego o comentario reportado por infracción de propiedad intelectual o código malicioso se suspende preventivamente hasta su verificación.
            </p>
            <p>
              Para solicitudes DMCA formales, utiliza el botón de reporte en la ficha del juego indicando el titular de derechos y la obra afectada.
            </p>
          </>
        )}
      </article>
    </div>
  );
}
