import TimeDurationInput from '../common/TimeDurationInput';
import {
  formatearDecimal,
  formatearEntero,
} from '../../utils/serviceUiConfig';
import { obtenerSufijoTasa } from '../../utils/distributions';

/**
 * Panel lateral izquierdo fijo con parámetros globales de la corrida
 * (unidad de tiempo con conversión automática, simulación por filas o por tiempo
 * y capacidad global), resumen vivo del sistema y botón de ejecución.
 */
export default function GlobalParamsRail({
  simulacion,
  resumenSistema,
  erroresGlobales = [],
  advertencias = [],
  mostrarErrores,
  tieneErrores,
  isDisabled,
  onActualizarSimulacion,
  onActualizarCapacidadGlobal,
  onEjecutarSimulacion,
}) {
  const esHoras = (simulacion.unidad_tiempo || 'horas') === 'horas';
  const esPorFilas = simulacion.tipo_simulacion !== 'tiempo';
  const capGlobal = simulacion.capacidad_global_sistema || {
    habilitada: false,
    capacidad: 100,
  };
  const sufijoTasa = obtenerSufijoTasa(simulacion.unidad_tiempo);

  const handleNumero = (campo, e) => {
    const raw = e.target.value;
    onActualizarSimulacion(campo, raw === '' ? '' : Number(raw));
  };

  return (
    <aside className='lg:sticky lg:top-gutter-xl flex flex-col gap-gutter-lg'>
      {/* Parámetros globales */}
      <section
        aria-labelledby='global-config-title'
        className='group bg-light-surface-container-lowest border-[1.5px] border-light-outline-variant transition-colors duration-state-change rounded p-gutter-xl shadow-[0_2px_6px_rgba(0,67,82,0.05),inset_0_1px_0_rgba(255,255,255,0.9)] flex flex-col gap-gutter-lg'
      >
        <header className='flex items-center gap-gutter-md border-b border-light-surface-container-high pb-gutter-md'>
          <div className='w-8 h-8 rounded bg-light-primary-tint text-light-on-primary-tint transition-colors duration-state-change flex items-center justify-center shrink-0'>
            <span
              className='material-symbols-outlined text-[18px]'
              aria-hidden='true'
            >
              settings
            </span>
          </div>
          <div>
            <h2
              id='global-config-title'
              className='font-title text-title-md text-light-on-surface'
            >
              Parámetros globales
            </h2>
            <p className='font-body text-body-sm text-light-on-surface-variant'>
              Unidad, horizonte y capacidad del sistema
            </p>
          </div>
        </header>

        {/* Unidad de tiempo */}
        <div className='flex flex-col gap-gutter-xs'>
          <span className='font-label text-label-md text-light-on-surface-variant'>
            Unidad de tiempo
          </span>
          <div
            role='tablist'
            aria-label='Unidad de tiempo'
            className='grid grid-cols-2 p-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant gap-gutter-xs'
          >
            <button
              role='tab'
              type='button'
              aria-selected={esHoras}
              onClick={() => onActualizarSimulacion('unidad_tiempo', 'horas')}
              className={`inline-flex items-center justify-center gap-gutter-xs px-gutter-sm py-gutter-sm rounded-sm transition-colors duration-state-change ${
                esHoras
                  ? 'bg-light-primary text-light-on-primary shadow-sm'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              <span className='font-label text-label-md'>Horas (h)</span>
            </button>
            <button
              role='tab'
              type='button'
              aria-selected={!esHoras}
              onClick={() => onActualizarSimulacion('unidad_tiempo', 'minutos')}
              className={`inline-flex items-center justify-center gap-gutter-xs px-gutter-sm py-gutter-sm rounded-sm transition-colors duration-state-change ${
                !esHoras
                  ? 'bg-light-primary text-light-on-primary shadow-sm'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              <span className='font-label text-label-md'>Minutos (min)</span>
            </button>
          </div>
        </div>

        {/* Tipo de simulación (Por filas / Por tiempo) */}
        <div className='flex flex-col gap-gutter-xs'>
          <span className='font-label text-label-md text-light-on-surface-variant'>
            Tipo de simulación
          </span>
          <div className='flex flex-col gap-gutter-md'>
            <div
              role='tablist'
              aria-label='Tipo de simulación'
              className='grid grid-cols-2 p-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant gap-gutter-xs'
            >
              <button
                role='tab'
                type='button'
                aria-selected={esPorFilas}
                onClick={() =>
                  onActualizarSimulacion('tipo_simulacion', 'filas')
                }
                className={`inline-flex items-center justify-center gap-gutter-xs px-gutter-sm py-gutter-sm rounded-sm transition-colors duration-state-change ${
                  esPorFilas
                    ? 'bg-light-primary text-light-on-primary shadow-sm'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <span
                  className='material-symbols-outlined text-[16px]'
                  aria-hidden='true'
                >
                  table_rows
                </span>
                <span className='font-label text-label-md'>Por filas</span>
              </button>
              <button
                role='tab'
                type='button'
                aria-selected={!esPorFilas}
                onClick={() =>
                  onActualizarSimulacion('tipo_simulacion', 'tiempo')
                }
                className={`inline-flex items-center justify-center gap-gutter-xs px-gutter-sm py-gutter-sm rounded-sm transition-colors duration-state-change ${
                  !esPorFilas
                    ? 'bg-light-primary text-light-on-primary shadow-sm'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <span
                  className='material-symbols-outlined text-[16px]'
                  aria-hidden='true'
                >
                  schedule
                </span>
                <span className='font-label text-label-md'>Por tiempo</span>
              </button>
            </div>

            {esPorFilas ? (
              <div className='flex flex-col gap-gutter-md'>
                <label className='flex flex-col gap-gutter-xs'>
                  <span className='font-label text-label-md text-light-on-surface-variant'>
                    Cantidad de filas a simular
                  </span>
                  <div className='relative flex items-center'>
                    <input
                      type='number'
                      min={1}
                      value={simulacion.cantidad_de_filas}
                      onChange={(e) => handleNumero('cantidad_de_filas', e)}
                      className='w-full rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest pl-gutter-md pr-14 py-gutter-sm font-mono text-mono-md tabular-nums text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary'
                    />
                    <span className='font-body text-body-sm text-light-outline absolute right-gutter-md pointer-events-none'>
                      filas
                    </span>
                  </div>
                </label>

                <div className='grid grid-cols-2 gap-gutter-md'>
                  <label className='flex flex-col gap-gutter-xs'>
                    <span className='font-label text-label-md text-light-on-surface-variant'>
                      Filas a mostrar
                    </span>
                    <input
                      type='number'
                      min={1}
                      value={simulacion.filas_a_mostrar}
                      onChange={(e) => handleNumero('filas_a_mostrar', e)}
                      className='w-full rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-mono text-mono-md tabular-nums text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary'
                    />
                  </label>

                  <label className='flex flex-col gap-gutter-xs'>
                    <span className='font-label text-label-md text-light-on-surface-variant'>
                      Fila desde
                    </span>
                    <input
                      type='number'
                      min={1}
                      value={simulacion.fila_desde}
                      onChange={(e) => handleNumero('fila_desde', e)}
                      className='w-full rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-mono text-mono-md tabular-nums text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary'
                    />
                  </label>
                </div>
              </div>
            ) : (
              <div className='flex flex-col gap-gutter-md'>
                <TimeDurationInput
                  label='Tiempo total a simular'
                  value={simulacion.tiempo_simulacion ?? 12}
                  includeSeconds
                  icon='timer'
                  required
                  onChange={(val) =>
                    onActualizarSimulacion('tiempo_simulacion', val)
                  }
                />

                <div className='grid grid-cols-2 gap-gutter-md'>
                  <label className='flex flex-col gap-gutter-xs'>
                    <span className='font-label text-label-md text-light-on-surface-variant'>
                      Filas a mostrar
                    </span>
                    <input
                      type='number'
                      min={1}
                      value={simulacion.filas_a_mostrar}
                      onChange={(e) => handleNumero('filas_a_mostrar', e)}
                      className='w-full rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-mono text-mono-md tabular-nums text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary'
                    />
                  </label>

                  <label className='flex flex-col gap-gutter-xs'>
                    <span className='font-label text-label-md text-light-on-surface-variant'>
                      Desde hora
                    </span>
                    <input
                      type='number'
                      min={0}
                      step='any'
                      value={simulacion.hora_desde ?? 0}
                      onChange={(e) => handleNumero('hora_desde', e)}
                      className='w-full rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-mono text-mono-md tabular-nums text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary'
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Capacidad global del sistema */}
        <div className='rounded border border-light-outline-variant/60 bg-light-surface-container-low p-gutter-md flex flex-col gap-gutter-sm'>
          <label className='inline-flex items-center justify-between gap-2 cursor-pointer'>
            <span className='font-label text-label-md text-light-on-surface'>
              Limitar capacidad del sistema
            </span>
            <input
              type='checkbox'
              checked={Boolean(capGlobal.habilitada)}
              onChange={(e) =>
                onActualizarCapacidadGlobal(
                  e.target.checked,
                  capGlobal.capacidad,
                )
              }
              className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
            />
          </label>

          {capGlobal.habilitada && (
            <div className='flex flex-col gap-1'>
              <div className='relative flex items-center'>
                <input
                  type='number'
                  min={1}
                  value={capGlobal.capacidad}
                  onChange={(e) =>
                    onActualizarCapacidadGlobal(
                      true,
                      e.target.value === '' ? '' : Number(e.target.value),
                    )
                  }
                  className='w-full rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest pl-gutter-sm pr-16 py-1.5 font-mono text-mono-md tabular-nums text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary'
                />
                <span className='font-body text-body-sm text-light-outline absolute right-gutter-sm pointer-events-none'>
                  clientes
                </span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Resumen del sistema y acción principal */}
      <section
        aria-labelledby='launch-summary-title'
        className='group bg-light-surface-container-lowest border-[1.5px] border-light-outline-variant  duration-state-change rounded p-gutter-xl shadow-[0_2px_6px_rgba(0,67,82,0.05),inset_0_1px_0_rgba(255,255,255,0.9)] flex flex-col gap-gutter-lg'
      >
        <header className='flex items-center justify-between gap-gutter-sm'>
          <h2
            id='launch-summary-title'
            className='font-title text-title-md text-light-on-surface'
          >
            Resumen del sistema
          </h2>
          <span
            role='status'
            className='inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-light-primary-tint text-light-on-primary-tint font-mono tabular-nums'
          >
            <span className='text-label-sm'>
              {resumenSistema.totalServicios}{' '}
              {resumenSistema.totalServicios === 1 ? 'servicio' : 'servicios'}
            </span>
          </span>
        </header>

        <dl className='grid grid-cols-2 gap-gutter-md bg-light-surface-container-low border border-light-outline-variant/60 rounded p-gutter-md'>
          <div className='flex flex-col gap-0.5'>
            <dt className='font-body text-body-sm text-light-on-surface-variant'>
              Servidores dedicados
            </dt>
            <dd className='font-mono text-mono-lg tabular-nums text-light-on-surface'>
              {formatearEntero(resumenSistema.totalServidores)}
            </dd>
          </div>
          <div className='flex flex-col gap-0.5'>
            <dt className='font-body text-body-sm text-light-on-surface-variant'>
              Llegada agregada
            </dt>
            <dd className='font-mono text-mono-lg tabular-nums text-light-on-surface'>
              {formatearDecimal(resumenSistema.llegadaTotal, 1)}{' '}
              <span className='text-body-sm font-body text-light-on-surface-variant'>
                {sufijoTasa}
              </span>
            </dd>
          </div>
          <div className='flex flex-col gap-0.5'>
            <dt className='font-body text-body-sm text-light-on-surface-variant'>
              Con llegadas directas
            </dt>
            <dd className='font-mono text-mono-md tabular-nums text-light-on-surface'>
              {resumenSistema.serviciosActivos} /{' '}
              {resumenSistema.totalServicios}
            </dd>
          </div>
          <div className='flex flex-col gap-0.5'>
            <dt className='font-body text-body-sm text-light-on-surface-variant'>
              Polivalentes activos
            </dt>
            <dd className='font-mono text-mono-md tabular-nums text-light-secondary'>
              {resumenSistema.totalPolivalentes}
            </dd>
          </div>
        </dl>

        {advertencias.length > 0 && (
          <div className='rounded bg-warning-container text-on-warning-container px-gutter-md py-gutter-sm flex items-start gap-gutter-sm'>
            <span className='material-symbols-outlined text-[18px] shrink-0 mt-0.5'>
              warning
            </span>
            <span className='font-body text-body-sm'>
              Hay {advertencias.length}{' '}
              {advertencias.length === 1
                ? 'advertencia no bloqueante'
                : 'advertencias no bloqueantes'}{' '}
              en la configuración.
            </span>
          </div>
        )}

        {mostrarErrores && tieneErrores && (
          <div
            role='alert'
            className='rounded bg-light-error-container text-light-on-error-container px-gutter-md py-gutter-sm flex flex-col gap-1'
          >
            <div className='flex items-center gap-gutter-xs font-label text-label-md'>
              <span className='material-symbols-outlined text-[18px]'>
                error
              </span>
              <span>Corrige los errores antes de simular</span>
            </div>
            {erroresGlobales.slice(0, 3).map((err, i) => (
              <span
                key={i}
                className='font-body text-body-sm'
              >
                • {err}
              </span>
            ))}
          </div>
        )}

        <footer className='flex flex-col gap-gutter-sm'>
          <button
            type='button'
            disabled={isDisabled}
            onClick={onEjecutarSimulacion}
            className='w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-md rounded bg-light-primary text-light-on-primary border border-light-primary shadow-sm hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 active:translate-y-px transition-colors duration-state-change disabled:opacity-60 disabled:cursor-not-allowed'
          >
            <span
              className='material-symbols-outlined text-[20px]'
              aria-hidden='true'
            >
              {isDisabled ? 'hourglass_empty' : 'play_arrow'}
            </span>
            <span className='font-label text-label-lg'>
              {isDisabled ? 'Procesando...' : 'Comenzar Simulación'}
            </span>
          </button>
        </footer>
      </section>
    </aside>
  );
}
