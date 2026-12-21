import { useState } from 'react';
import InterruptionListEditor from './InterruptionListEditor';

/**
 * Sección para gestionar interrupciones globales del sistema
 * (afectan simultáneamente a múltiples servicios y/o servidores polivalentes).
 */
export default function GlobalInterruptionsSection({
  interrupcionesGlobales = [],
  servicios = [],
  unidadTiempo = 'horas',
  onActualizarLista,
}) {
  const [expandido, setExpandido] = useState(
    interrupcionesGlobales.length > 0
  );

  return (
    <section
      aria-labelledby='global-interruptions-title'
      className='bg-light-surface-container-lowest border-[1.5px] border-light-outline-variant rounded shadow-[0_2px_6px_rgba(0,67,82,0.05),inset_0_1px_0_rgba(255,255,255,0.9)] overflow-hidden'
    >
      <button
        type='button'
        onClick={() => setExpandido((v) => !v)}
        className='w-full px-gutter-xl py-gutter-lg flex items-center justify-between gap-gutter-md text-left hover:bg-light-surface-container-low/60 transition-colors'
      >
        <div className='flex items-center gap-gutter-md'>
          <div className='w-9 h-9 rounded bg-warning-container text-on-warning-container flex items-center justify-center shrink-0'>
            <span className='material-symbols-outlined text-[20px]'>
              electric_bolt
            </span>
          </div>
          <div>
            <div className='flex items-center gap-gutter-sm'>
              <h2
                id='global-interruptions-title'
                className='font-title text-title-md text-light-on-surface'
              >
                Interrupciones Globales del Sistema
              </h2>
              <span className='px-2 py-0.5 rounded-full bg-light-surface-container-high text-light-on-surface-variant font-mono text-label-sm'>
                {interrupcionesGlobales.length}
              </span>
            </div>
            <p className='font-body text-body-sm text-light-on-surface-variant'>
              Cortes de energía, pausas operativas o eventos que afectan varios
              servicios simultáneamente
            </p>
          </div>
        </div>

        <span
          className={`material-symbols-outlined text-[22px] text-light-on-surface-variant transition-transform duration-150 ${
            expandido ? 'rotate-180' : ''
          }`}
        >
          expand_more
        </span>
      </button>

      {expandido && (
        <div className='border-t border-light-surface-container-high p-gutter-xl'>
          <InterruptionListEditor
            interrupciones={interrupcionesGlobales}
            onChange={onActualizarLista}
            modo='global'
            unidadTiempo={unidadTiempo}
            todosLosServicios={servicios}
          />
        </div>
      )}
    </section>
  );
}
