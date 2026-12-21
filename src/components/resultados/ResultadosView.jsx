import { useState } from 'react';
import {
  formatearDecimal,
  formatearEntero,
  obtenerClasesBadgeOcupacion,
  obtenerIconoServicio,
} from '../../utils/serviceUiConfig';
import { formatHoursToHHMMSS } from '../../utils/timeFormatter';

const descargarArchivo = (contenido, nombreArchivo, tipoMime) => {
  const blob = new Blob([contenido], { type: tipoMime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nombreArchivo;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

const exportarMetricasCSV = (metricas) => {
  const encabezados = [
    'Servicio',
    'Atendidos',
    'EnColaFinal',
    'Abandonos',
    'Rechazados',
    'Disconformes',
    'PorcDisconformes',
    'EsperaPromedioH',
    'OcupacionPorc',
    'MaxCola',
  ];
  const filas = Object.values(metricas.servicios || {}).map((s) =>
    [
      `"${String(s.nombre || '').replace(/"/g, '""')}"`,
      s.clientes_atendidos,
      s.clientes_en_cola_final,
      s.abandonos,
      s.rechazados,
      s.clientes_disconformes,
      s.porcentaje_disconformes.toFixed(2),
      s.tiempo_promedio_de_espera.toFixed(6),
      s.porcentaje_de_ocupacion.toFixed(2),
      s.maxima_cola,
    ].join(',')
  );
  const csv = [encabezados.join(','), ...filas].join('\n');
  descargarArchivo(
    csv,
    `queuelab_resultados_${new Date().toISOString().slice(0, 10)}.csv`,
    'text/csv;charset=utf-8;'
  );
};

const exportarMetricasJSON = (metricas, configuracion) => {
  const payload = {
    exportado_en: new Date().toISOString(),
    configuracion,
    metricas,
  };
  descargarArchivo(
    JSON.stringify(payload, null, 2),
    `queuelab_resultados_${new Date().toISOString().slice(0, 10)}.json`,
    'application/json'
  );
};

function ServiceResultsCard({ servicio }) {
  const [colaActivaId, setColaActivaId] = useState('todas');

  const colas = servicio.colas || [];
  const tieneMultiplesColas = colas.length > 1;
  const colaSeleccionada =
    colaActivaId === 'todas'
      ? null
      : colas.find((c) => c.id === colaActivaId) || null;

  const badgeOcup = obtenerClasesBadgeOcupacion(
    servicio.porcentaje_de_ocupacion
  );

  const hayInterrupcionPermanente = (servicio.servidores || []).some(
    (s) => s.tiene_interrupcion_permanente
  );

  return (
    <article className='bg-light-surface-container-lowest border-[1.5px] border-light-outline-variant rounded shadow-[0_2px_6px_rgba(0,67,82,0.05)] p-gutter-xl flex flex-col gap-gutter-lg'>
      {/* Encabezado */}
      <header className='flex flex-wrap items-start justify-between gap-gutter-md border-b border-light-surface-container-high pb-gutter-md'>
        <div className='flex items-center gap-gutter-md min-w-0'>
          <div className='w-10 h-10 rounded bg-light-primary-tint text-light-on-primary-tint flex items-center justify-center shrink-0'>
            <span className='material-symbols-outlined text-[20px]'>
              {obtenerIconoServicio(servicio)}
            </span>
          </div>
          <div className='min-w-0'>
            <h3 className='font-title text-title-md text-light-on-surface truncate'>
              {servicio.nombre}
            </h3>
            {!servicio.tiene_llegadas_directas && (
              <span className='font-body text-body-sm text-light-primary'>
                Solo clientes por derivación
              </span>
            )}
          </div>
        </div>

        <span
          className={`px-2.5 py-0.5 rounded-full font-mono text-label-md ${badgeOcup}`}
        >
          Ocupación: {formatearDecimal(servicio.porcentaje_de_ocupacion, 1)}%
        </span>
      </header>

      {/* Indicadores principales (incluyendo Disconformidad, Abandonos y Rechazos) */}
      <dl className='grid grid-cols-2 sm:grid-cols-3 gap-gutter-md'>
        <div className='rounded bg-light-surface-container-low p-gutter-sm'>
          <dt className='font-body text-body-sm text-light-on-surface-variant'>
            Atendidos
          </dt>
          <dd className='font-mono text-mono-lg text-light-on-surface tabular-nums'>
            {formatearEntero(servicio.clientes_atendidos)}
          </dd>
        </div>

        <div className='rounded bg-light-surface-container-low p-gutter-sm'>
          <dt className='font-body text-body-sm text-light-on-surface-variant'>
            Espera promedio
          </dt>
          <dd className='font-mono text-mono-lg text-light-on-surface tabular-nums'>
            {formatHoursToHHMMSS(servicio.tiempo_promedio_de_espera)}
          </dd>
        </div>

        <div className='rounded bg-light-surface-container-low p-gutter-sm'>
          <dt className='font-body text-body-sm text-light-on-surface-variant'>
            Máx. en cola (final: {servicio.clientes_en_cola_final})
          </dt>
          <dd className='font-mono text-mono-lg text-light-on-surface tabular-nums'>
            {formatearEntero(servicio.maxima_cola)}
          </dd>
        </div>

        <div className='rounded bg-light-surface-container-low p-gutter-sm'>
          <dt className='font-body text-body-sm text-light-on-surface-variant'>
            Abandonos
          </dt>
          <dd className='font-mono text-mono-md text-light-error tabular-nums'>
            {formatearEntero(servicio.abandonos)}
          </dd>
        </div>

        <div className='rounded bg-light-surface-container-low p-gutter-sm'>
          <dt className='font-body text-body-sm text-light-on-surface-variant'>
            Rechazados
          </dt>
          <dd className='font-mono text-mono-md text-light-error tabular-nums'>
            {formatearEntero(servicio.rechazados)}
          </dd>
        </div>

        <div className='rounded bg-warning-container/60 p-gutter-sm'>
          <dt className='font-body text-body-sm text-on-warning-container'>
            Clientes disconformes
          </dt>
          <dd className='font-mono text-mono-md text-on-warning-container tabular-nums'>
            {formatearEntero(servicio.clientes_disconformes)}{' '}
            <span className='text-body-sm'>
              ({formatearDecimal(servicio.porcentaje_disconformes, 1)}%)
            </span>
          </dd>
        </div>
      </dl>

      {/* Desglose por cola (pestañas dinámicas para N colas) */}
      {tieneMultiplesColas && (
        <div className='flex flex-col gap-gutter-sm'>
          <div className='flex flex-wrap gap-1 border-b border-light-outline-variant/60 pb-2'>
            <button
              type='button'
              onClick={() => setColaActivaId('todas')}
              className={`px-2.5 py-1 rounded font-label text-label-sm transition-colors ${
                colaActivaId === 'todas'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              Todas las colas ({colas.length})
            </button>
            {colas.map((cola) => (
              <button
                key={cola.id}
                type='button'
                onClick={() => setColaActivaId(cola.id)}
                className={`px-2.5 py-1 rounded font-label text-label-sm transition-colors ${
                  colaActivaId === cola.id
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                P{cola.prioridad} · {cola.nombre}
              </button>
            ))}
          </div>

          {colaSeleccionada ? (
            <div className='grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm rounded border border-light-outline-variant/60 bg-light-surface-container-low p-gutter-sm font-body text-body-sm'>
              <div>
                <span className='text-light-on-surface-variant block'>
                  Atendidos
                </span>
                <strong className='font-mono'>
                  {colaSeleccionada.clientes_atendidos}
                </strong>
              </div>
              <div>
                <span className='text-light-on-surface-variant block'>
                  Espera prom.
                </span>
                <strong className='font-mono'>
                  {formatHoursToHHMMSS(
                    colaSeleccionada.tiempo_promedio_de_espera
                  )}
                </strong>
              </div>
              <div>
                <span className='text-light-on-surface-variant block'>
                  Long. máx.
                </span>
                <strong className='font-mono'>
                  {colaSeleccionada.longitud_maxima}
                </strong>
              </div>
              <div>
                <span className='text-light-on-surface-variant block'>
                  Aband. / Disconf.
                </span>
                <strong className='font-mono'>
                  {colaSeleccionada.abandonos} /{' '}
                  {colaSeleccionada.clientes_disconformes}
                </strong>
              </div>
            </div>
          ) : (
            <div className='max-h-40 overflow-y-auto flex flex-col gap-1 pr-1'>
              {colas.map((cola) => (
                <div
                  key={cola.id}
                  className='flex flex-wrap items-center justify-between gap-2 rounded border border-light-outline-variant/50 bg-light-surface-container-low px-gutter-sm py-1 font-body text-body-sm'
                >
                  <span className='font-label text-light-on-surface'>
                    P{cola.prioridad} · {cola.nombre} ({cola.disciplina})
                  </span>
                  <span className='font-mono text-mono-sm text-light-on-surface-variant'>
                    At: {cola.clientes_atendidos} · Esp:{' '}
                    {formatHoursToHHMMSS(cola.tiempo_promedio_de_espera)} ·
                    Disconf: {cola.clientes_disconformes}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Desglose por tipo de solicitud */}
      {servicio.tipos_solicitud?.length > 1 && (
        <div className='flex flex-col gap-1'>
          <span className='font-label text-label-sm text-light-on-surface-variant'>
            Desglose por tipo de solicitud
          </span>
          <div className='grid grid-cols-1 sm:grid-cols-2 gap-1.5'>
            {servicio.tipos_solicitud.map((sol) => (
              <div
                key={sol.id}
                className='rounded border border-light-outline-variant/60 bg-light-surface-container-low px-gutter-sm py-1.5 flex items-center justify-between font-body text-body-sm'
              >
                <span className='truncate'>{sol.nombre}</span>
                <span className='font-mono text-mono-sm text-light-on-surface'>
                  {sol.clientes_atendidos} cl ·{' '}
                  {formatHoursToHHMMSS(sol.tiempo_promedio_atencion)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Desglose por servidor dedicado */}
      <div className='flex flex-col gap-1.5'>
        <span className='font-label text-label-sm text-light-on-surface-variant'>
          Ocupación por servidor dedicado ({servicio.servidores?.length || 0})
        </span>
        <div className='max-h-44 overflow-y-auto flex flex-col gap-1.5 pr-1'>
          {(servicio.servidores || []).map((srv) => (
            <div
              key={srv.id}
              className='rounded border border-light-outline-variant/60 bg-light-surface-container-low px-gutter-sm py-1.5 flex flex-col gap-1'
            >
              <div className='flex items-center justify-between gap-2'>
                <span className='font-label text-label-md text-light-on-surface'>
                  {srv.nombre}
                  {srv.tiene_interrupcion_permanente && (
                    <span className='ml-1.5 font-body text-body-sm text-on-warning-container'>
                      (Perm. @{' '}
                      {formatHoursToHHMMSS(
                        srv.instante_interrupcion_permanente
                      )}
                      )
                    </span>
                  )}
                </span>
                <span className='font-mono text-mono-sm text-light-primary'>
                  {formatearDecimal(srv.porcentaje_ocupacion, 1)}% ·{' '}
                  {srv.clientes_atendidos} cl
                </span>
              </div>
              <div className='w-full h-2 rounded-full bg-light-surface-container-high overflow-hidden flex'>
                <div
                  style={{ width: `${Math.min(100, srv.porcentaje_ocupacion)}%` }}
                  className='bg-light-primary h-full'
                />
              </div>
            </div>
          ))}
        </div>
        {hayInterrupcionPermanente && (
          <p className='font-body text-body-sm text-on-warning-container bg-warning-container/60 rounded px-gutter-sm py-1'>
            En servidores con interrupción permanente, el % de ocupación se
            calcula sobre su ventana efectiva hasta el corte.
          </p>
        )}
      </div>
    </article>
  );
}

/**
 * Vista de resultados de simulación de corrida única, libre de comparativas What-If,
 * con exportación a JSON y CSV para análisis externo.
 */
export default function ResultadosView({
  resultados,
  configuracion,
  filasSimuladasCount,
}) {
  const metricas = resultados?.metricas;
  if (!metricas) return null;

  const listaServicios = Object.values(metricas.servicios || {});
  const maximos = metricas.valores_maximos || {};
  const polivalentes = metricas.servidores_polivalentes || [];

  return (
    <main className='flex-1 w-full max-w-[1360px] mx-auto px-page-margin py-gutter-xl flex flex-col gap-gutter-2xl'>
      {/* Encabezado y exportación */}
      <header className='bg-light-surface-container-lowest border-[1.5px] border-light-outline-variant rounded p-gutter-xl shadow-[0_2px_6px_rgba(0,67,82,0.05)] flex flex-wrap items-center justify-between gap-gutter-lg'>
        <div>
          <h1 className='font-headline text-headline-sm text-light-on-surface'>
            Resultados de Simulación
          </h1>
          <p className='font-body text-body-md text-light-on-surface-variant'>
            Horizonte simulado:{' '}
            <strong className='font-mono text-light-on-surface'>
              {formatHoursToHHMMSS(metricas.tiempo_simulacion)}
            </strong>{' '}
            · Última fila capturada:{' '}
            <strong className='font-mono text-light-on-surface'>
              {formatearEntero(filasSimuladasCount)}
            </strong>
            {Number.isFinite(metricas.capacidad_global) && (
              <>
                {' '}
                · Rechazos por capacidad global ({metricas.capacidad_global}):{' '}
                <strong className='font-mono text-light-error'>
                  {formatearEntero(metricas.rechazados_capacidad_global)}
                </strong>
              </>
            )}
          </p>
        </div>

        <div className='flex flex-wrap items-center gap-gutter-sm'>
          <button
            type='button'
            onClick={() => exportarMetricasCSV(metricas)}
            className='inline-flex items-center gap-1.5 px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:border-light-primary font-label text-label-md'
          >
            <span className='material-symbols-outlined text-[18px]'>
              download
            </span>
            <span>Exportar CSV</span>
          </button>
          <button
            type='button'
            onClick={() => exportarMetricasJSON(metricas, configuracion)}
            className='inline-flex items-center gap-1.5 px-gutter-md py-gutter-sm rounded border border-light-primary bg-light-primary-tint text-light-primary hover:bg-light-primary hover:text-light-on-primary transition-colors font-label text-label-md'
          >
            <span className='material-symbols-outlined text-[18px]'>
              data_object
            </span>
            <span>Exportar JSON</span>
          </button>
        </div>
      </header>

      {/* Picos globales del sistema */}
      <section aria-labelledby='kpis-summary-title'>
        <h2
          id='kpis-summary-title'
          className='font-title text-title-md text-light-on-surface mb-gutter-md'
        >
          Indicadores Destacados
        </h2>
        <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md'>
          <div className='rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md'>
            <span className='font-body text-body-sm text-light-on-surface-variant'>
              Mayor espera promedio
            </span>
            <p className='font-mono text-headline-sm text-light-on-surface mt-1'>
              {formatHoursToHHMMSS(maximos.tiempo_de_espera?.valor || 0)}
            </p>
            <span className='font-label text-label-md text-light-primary'>
              {maximos.tiempo_de_espera?.servicioNombre || '-'}
            </span>
          </div>

          <div className='rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md'>
            <span className='font-body text-body-sm text-light-on-surface-variant'>
              Mayor ocupación
            </span>
            <p className='font-mono text-headline-sm text-light-on-surface mt-1'>
              {formatearDecimal(maximos.porcentaje_de_ocupacion?.valor || 0, 1)}%
            </p>
            <span className='font-label text-label-md text-light-primary'>
              {maximos.porcentaje_de_ocupacion?.servicioNombre || '-'}
            </span>
          </div>

          <div className='rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md'>
            <span className='font-body text-body-sm text-light-on-surface-variant'>
              Más clientes atendidos
            </span>
            <p className='font-mono text-headline-sm text-light-on-surface mt-1'>
              {formatearEntero(maximos.clientes_atendidos?.valor || 0)}
            </p>
            <span className='font-label text-label-md text-light-primary'>
              {maximos.clientes_atendidos?.servicioNombre || '-'}
            </span>
          </div>

          <div className='rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md'>
            <span className='font-body text-body-sm text-light-on-surface-variant'>
              Longitud máxima de cola
            </span>
            <p className='font-mono text-headline-sm text-light-on-surface mt-1'>
              {formatearEntero(maximos.maxima_cola?.valor || 0)}
            </p>
            <span className='font-label text-label-md text-light-primary'>
              {maximos.maxima_cola?.servicioNombre || '-'}
            </span>
          </div>

          <div className='rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md'>
            <span className='font-body text-body-sm text-light-on-surface-variant'>
              Más abandonos y rechazos
            </span>
            <p className='font-mono text-headline-sm text-light-error mt-1'>
              {formatearEntero(maximos.abandonos_y_rechazos?.valor || 0)}
            </p>
            <span className='font-label text-label-md text-light-primary'>
              {maximos.abandonos_y_rechazos?.servicioNombre || '-'}
            </span>
          </div>

          <div className='rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md'>
            <span className='font-body text-body-sm text-light-on-surface-variant'>
              Más clientes disconformes
            </span>
            <p className='font-mono text-headline-sm text-on-warning-container mt-1'>
              {formatearEntero(maximos.clientes_disconformes?.valor || 0)}
            </p>
            <span className='font-label text-label-md text-light-primary'>
              {maximos.clientes_disconformes?.servicioNombre || '-'}
            </span>
          </div>
        </div>
      </section>

      {/* Servidores Polivalentes (Ocioso / Ocupado / En tránsito / Interrumpido) */}
      {polivalentes.length > 0 && (
        <section
          aria-labelledby='polivalent-results-title'
          className='flex flex-col gap-gutter-md'
        >
          <h2
            id='polivalent-results-title'
            className='font-title text-title-lg text-light-on-surface'
          >
            Rendimiento de Servidores Polivalentes
          </h2>
          <div className='grid grid-cols-1 md:grid-cols-2 gap-gutter-lg'>
            {polivalentes.map((pol) => (
              <article
                key={pol.id}
                className='bg-light-surface-container-lowest border-[1.5px] border-light-outline-variant rounded p-gutter-xl shadow-[0_2px_6px_rgba(0,67,82,0.05)] flex flex-col gap-gutter-md'
              >
                <div className='flex items-center justify-between gap-2'>
                  <h3 className='font-title text-title-md text-light-on-surface'>
                    {pol.nombre}
                  </h3>
                  <span className='font-mono text-mono-sm text-light-primary'>
                    {formatearEntero(pol.clientes_atendidos)} atendidos ·{' '}
                    {formatearEntero(pol.traslados_realizados)} traslados
                  </span>
                </div>

                {/* Barra apilada de 4 estados: Ocupado, En tránsito, Interrumpido, Ocioso */}
                <div className='w-full h-4 rounded-full bg-light-surface-container-high overflow-hidden flex'>
                  <div
                    style={{ width: `${pol.porcentaje_ocupado}%` }}
                    title={`Ocupado: ${formatearDecimal(pol.porcentaje_ocupado, 1)}%`}
                    className='bg-light-primary h-full'
                  />
                  <div
                    style={{ width: `${pol.porcentaje_en_transito}%` }}
                    title={`En tránsito: ${formatearDecimal(pol.porcentaje_en_transito, 1)}%`}
                    className='bg-light-secondary h-full'
                  />
                  <div
                    style={{ width: `${pol.porcentaje_interrumpido}%` }}
                    title={`Interrumpido: ${formatearDecimal(pol.porcentaje_interrumpido, 1)}%`}
                    className='bg-warning h-full'
                  />
                </div>

                <div className='grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm font-body text-body-sm'>
                  <div>
                    <span className='inline-flex items-center gap-1 text-light-on-surface-variant'>
                      <span className='w-2.5 h-2.5 rounded-full bg-light-primary' />
                      Ocupado
                    </span>
                    <strong className='block font-mono'>
                      {formatearDecimal(pol.porcentaje_ocupado, 1)}%
                    </strong>
                    <span className='font-mono text-label-sm text-light-on-surface-variant'>
                      {formatHoursToHHMMSS(pol.tiempo_ocupado)}
                    </span>
                  </div>

                  <div>
                    <span className='inline-flex items-center gap-1 text-light-on-surface-variant'>
                      <span className='w-2.5 h-2.5 rounded-full bg-light-secondary' />
                      En tránsito
                    </span>
                    <strong className='block font-mono'>
                      {formatearDecimal(pol.porcentaje_en_transito, 1)}%
                    </strong>
                    <span className='font-mono text-label-sm text-light-on-surface-variant'>
                      {formatHoursToHHMMSS(pol.tiempo_en_transito)}
                    </span>
                  </div>

                  <div>
                    <span className='inline-flex items-center gap-1 text-light-on-surface-variant'>
                      <span className='w-2.5 h-2.5 rounded-full bg-warning' />
                      Interrumpido
                    </span>
                    <strong className='block font-mono'>
                      {formatearDecimal(pol.porcentaje_interrumpido, 1)}%
                    </strong>
                    <span className='font-mono text-label-sm text-light-on-surface-variant'>
                      {formatHoursToHHMMSS(pol.tiempo_interrumpido)}
                    </span>
                  </div>

                  <div>
                    <span className='inline-flex items-center gap-1 text-light-on-surface-variant'>
                      <span className='w-2.5 h-2.5 rounded-full bg-light-outline-variant' />
                      Ocioso
                    </span>
                    <strong className='block font-mono'>
                      {formatearDecimal(pol.porcentaje_ocioso, 1)}%
                    </strong>
                    <span className='font-mono text-label-sm text-light-on-surface-variant'>
                      {formatHoursToHHMMSS(pol.tiempo_ocioso)}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Tarjetas por servicio */}
      <section aria-labelledby='services-results-title'>
        <h2
          id='services-results-title'
          className='font-title text-title-lg text-light-on-surface mb-gutter-md'
        >
          Métricas por Servicio ({listaServicios.length})
        </h2>
        <div className='grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg'>
          {listaServicios.map((srv) => (
            <ServiceResultsCard key={srv.id} servicio={srv} />
          ))}
        </div>
      </section>
    </main>
  );
}
