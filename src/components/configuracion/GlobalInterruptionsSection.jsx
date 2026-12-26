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
  return (
    <InterruptionListEditor
      interrupciones={interrupcionesGlobales}
      onChange={onActualizarLista}
      modo='global'
      unidadTiempo={unidadTiempo}
      todosLosServicios={servicios}
      label={
        <>
          <div className='flex items-center gap-gutter-md mb-1'>
            <div>
              <div className='flex items-center gap-gutter-sm'>
                <h2
                  id='global-interruptions-title'
                  className='font-title text-title-md text-light-on-surface'
                >
                  Interrupciones Globales del Sistema{' '}
                  <span className='ml-1 px-2.5 py-0.5 rounded-full bg-light-surface-container-high text-light-on-surface font-mono text-label-md'>
                    {interrupcionesGlobales.length}
                  </span>
                </h2>
              </div>
              <p className='font-body text-body-md text-light-on-surface-variant'>
                Cortes de energía, pausas operativas o eventos que afectan
                varios servicios simultáneamente
              </p>
            </div>
          </div>
        </>
      }
    />
  );
}
