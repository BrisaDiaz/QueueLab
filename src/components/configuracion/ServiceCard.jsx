import {
  calcularTasaEquivalente,
  formatearResumenDistribucion,
  obtenerSufijoTasa,
  obtenerSufijoTiempo,
} from '../../utils/distributions';
import {
  formatearDecimal,
  obtenerIconoServicio,
} from '../../utils/serviceUiConfig';

/**
 * Tarjeta de resumen de solo lectura de un servicio dentro del tablero principal.
 * Muestra TODAS las colas y TODOS los servidores heterogéneos sin truncamiento
 * (utilizando contenedores con scroll cuando superan la altura máxima).
 */
export default function ServiceCard({
  servicio,
  todosLosServicios = [],
  servidoresPolivalentes = [],
  unidadTiempo = 'horas',
  errores = [],
  advertencias = [],
  mostrarErrores = false,
  onEditar,
  onEliminar,
}) {
  const sufijoTiempo = obtenerSufijoTiempo(unidadTiempo);
  const sufijoTasa = obtenerSufijoTasa(unidadTiempo);
  const sinLlegadas = servicio.llegadas?.distribucion === 'ninguna';
  const tasaLlegadaEq = sinLlegadas
    ? 0
    : calcularTasaEquivalente(servicio.llegadas);

  const polivalentesAsignados = servidoresPolivalentes.filter(
    (pol) =>
      pol.activo !== false &&
      (pol.asignaciones || []).some((a) => a.servicio_id === servicio.id)
  );

  const colasOrdenadas = [...(servicio.colas || [])].sort(
    (a, b) => (a.prioridad || 1) - (b.prioridad || 1)
  );

  const srv = servicio.servidores || {};
  const esHeterogeneo = srv.modo === 'heterogeneo';
  const cantidadDedicados = esHeterogeneo
    ? (srv.heterogeneos || []).length
    : Number.isFinite(parseInt(srv.cantidad, 10))
      ? Math.max(0, parseInt(srv.cantidad, 10))
      : 0;

  return (
    <article className='group bg-light-surface-container-lowest border-[1.5px] border-light-outline-variant transition-colors duration-state-change rounded shadow-[0_2px_6px_rgba(0,67,82,0.05),inset_0_1px_0_rgba(255,255,255,0.9)] flex flex-col justify-between'>
      <div className='p-gutter-xl flex flex-col gap-gutter-md'>
        {/* Header de la tarjeta */}
        <header className='flex items-start justify-between gap-gutter-md'>
          <div className='flex items-center gap-gutter-md min-w-0'>
            <div className='w-10 h-10 rounded bg-light-primary-tint text-light-on-primary-tint transition-colors duration-state-change flex items-center justify-center shrink-0'>
              <span
                className='material-symbols-outlined text-[20px]'
                aria-hidden='true'
              >
                {obtenerIconoServicio(servicio)}
              </span>
            </div>
            <div className='min-w-0'>
              <h3 className='font-title text-title-md text-light-on-surface truncate'>
                {servicio.nombre}
              </h3>
              <p className='font-body text-body-sm text-light-on-surface-variant truncate'>
                {sinLlegadas
                  ? 'Sin llegadas directas (solo derivados)'
                  : `~${formatearDecimal(tasaLlegadaEq, 1)} ${sufijoTasa}`}
              </p>
            </div>
          </div>

          <div className='flex items-center gap-1 shrink-0'>
            <button
              type='button'
              onClick={() => onEditar(servicio)}
              aria-label={`Editar ${servicio.nombre}`}
              className='inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-container-low text-light-primary border border-light-outline-variant hover:border-light-primary hover:bg-light-primary-tint transition-colors'
            >
              <span className='material-symbols-outlined text-[18px]'>
                edit
              </span>
            </button>
            <button
              type='button'
              onClick={() => onEliminar(servicio)}
              aria-label={`Eliminar ${servicio.nombre}`}
              className='inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-container-low text-light-on-surface-variant border border-light-outline-variant hover:text-light-error hover:border-light-error/40 hover:bg-light-error-container transition-colors'
            >
              <span className='material-symbols-outlined text-[18px]'>
                delete
              </span>
            </button>
          </div>
        </header>

        {/* Píldoras resumen */}
        <div className='flex flex-wrap gap-1.5'>
          <span className='inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-surface-container-high text-light-on-surface font-label text-label-sm'>
            <span className='material-symbols-outlined text-[14px]'>
              person
            </span>
            {cantidadDedicados} {esHeterogeneo ? 'heterog.' : 'homog.'}
          </span>

          {servicio.prioridad_preemptiva && colasOrdenadas.length > 1 && (
            <span className='inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-primary-tint text-light-on-primary-tint font-label text-label-sm'>
              Prioridad preemptiva
            </span>
          )}

          {servicio.tipos_solicitud_habilitado &&
            servicio.tipos_solicitud?.length > 0 && (
              <span className='inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm'>
                {servicio.tipos_solicitud.length} solicitudes
              </span>
            )}

          {servicio.interrupciones?.length > 0 && (
            <span className='inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm'>
              {servicio.interrupciones.length} interrup.
            </span>
          )}

          {polivalentesAsignados.length > 0 && (
            <span className='inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm'>
              +{polivalentesAsignados.length} polivalente
              {polivalentesAsignados.length > 1 ? 's' : ''}
            </span>
          )}
        </div>

        {/* Colas configuradas (todas visibles con scroll vertical si son muchas) */}
        <div className='flex flex-col gap-1'>
          <span className='font-label text-label-sm text-light-on-surface-variant'>
            Colas ({colasOrdenadas.length})
          </span>
          <div className='max-h-40 overflow-y-auto flex flex-col gap-1.5 pr-1'>
            {colasOrdenadas.map((cola) => (
              <div
                key={cola.id}
                className='rounded border border-light-outline-variant/60 bg-light-surface-container-low px-gutter-sm py-1.5 flex flex-wrap items-center justify-between gap-2 font-body text-body-sm'
              >
                <div className='flex items-center gap-1.5 min-w-0'>
                  <span className='font-mono text-label-sm px-1.5 py-0.5 rounded bg-light-surface-container-high text-light-primary'>
                    P{cola.prioridad}
                  </span>
                  <span className='font-label text-light-on-surface truncate'>
                    {cola.nombre}
                  </span>
                  <span className='font-mono text-label-sm text-light-on-surface-variant'>
                    {cola.disciplina}
                  </span>
                </div>
                <div className='flex flex-wrap items-center gap-1.5 font-mono text-label-sm text-light-on-surface-variant'>
                  {!sinLlegadas && (
                    <span className='px-1.5 py-0.5 rounded bg-light-surface-container-lowest border border-light-outline-variant/50'>
                      {cola.porcentaje_clientes}%
                    </span>
                  )}
                  {cola.capacidad_habilitada && (
                    <span className='text-light-secondary'>
                      Máx {cola.capacidad_maxima}
                    </span>
                  )}
                  {cola.abandono_habilitado && (
                    <span className='text-light-error'>Abandono</span>
                  )}
                  {cola.tiempo_disconformidad_habilitado && (
                    <span className='text-on-warning-container'>Disconf.</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Servidores dedicados (todos visibles con scroll si heterogéneos) */}
        <div className='flex flex-col gap-1'>
          <span className='font-label text-label-sm text-light-on-surface-variant'>
            Servidores dedicados
          </span>
          {!esHeterogeneo ? (
            <div className='rounded border border-light-outline-variant/60 bg-light-surface-container-low px-gutter-sm py-1.5 font-body text-body-sm text-light-on-surface flex items-center justify-between gap-2'>
              <span>
                {cantidadDedicados === 0
                  ? 'Sin servidores dedicados (solo polivalentes)'
                  : `${cantidadDedicados} servidor${cantidadDedicados > 1 ? 'es' : ''} homogéneo${cantidadDedicados > 1 ? 's' : ''}`}
              </span>
              {cantidadDedicados > 0 && (
                <span className='font-mono text-mono-sm text-light-on-surface-variant'>
                  {srv.usar_tiempo_por_solicitud &&
                  servicio.tipos_solicitud_habilitado
                    ? 'Tiempo por solicitud'
                    : formatearResumenDistribucion(
                        srv.distribucion_atencion,
                        sufijoTiempo,
                      )}
                </span>
              )}
            </div>
          ) : (srv.heterogeneos || []).length === 0 ? (
            <div className='rounded border border-light-outline-variant/60 bg-light-surface-container-low px-gutter-sm py-1.5 font-body text-body-sm text-light-on-surface'>
              Sin servidores dedicados (solo polivalentes)
            </div>
          ) : (
            <div className='max-h-40 overflow-y-auto flex flex-col gap-1.5 pr-1'>
              {(srv.heterogeneos || []).map((h) => (
                <div
                  key={h.id}
                  className='rounded border border-light-outline-variant/60 bg-light-surface-container-low px-gutter-sm py-1.5 flex items-center justify-between gap-2 font-body text-body-sm'
                >
                  <span className='font-label text-light-on-surface truncate'>
                    {h.nombre}
                  </span>
                  <span className='font-mono text-mono-sm text-light-on-surface-variant truncate'>
                    {h.usar_tiempo_por_solicitud &&
                    servicio.tipos_solicitud_habilitado
                      ? 'Tiempo por solicitud'
                      : formatearResumenDistribucion(
                          h.distribucion_atencion,
                          sufijoTiempo,
                        )}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Derivaciones subsiguientes */}
        {servicio.servicios_subsiguientes?.length > 0 && (
          <div className='flex flex-wrap items-center gap-1.5'>
            <span className='font-label text-label-sm text-light-on-surface-variant'>
              Deriva a:
            </span>
            {servicio.servicios_subsiguientes.map((der) => {
              const destino = todosLosServicios.find(
                (s) => s.id === der.servicio_destino_id,
              );
              const esAuto = der.servicio_destino_id === servicio.id;
              return (
                <span
                  key={der.id}
                  className='inline-flex items-center gap-1 px-2 py-0.5 rounded bg-light-surface-container-high font-body text-body-sm text-light-on-surface'
                >
                  <span className='material-symbols-outlined text-[14px] text-light-primary'>
                    {esAuto ? 'replay' : 'arrow_forward'}
                  </span>
                  <span>{destino?.nombre || 'Destino'}</span>
                  <span className='font-mono text-label-sm text-light-primary'>
                    ({der.probabilidad}%)
                  </span>
                </span>
              );
            })}
          </div>
        )}

        {/* Errores y advertencias */}
        {advertencias.length > 0 && (
          <div className='rounded bg-warning-container text-on-warning-container px-gutter-sm py-1.5 font-body text-body-sm flex items-start gap-1.5'>
            <span className='material-symbols-outlined text-[16px] shrink-0 mt-0.5'>
              warning
            </span>
            <div className='flex flex-col'>
              {advertencias.map((adv, idx) => (
                <span key={idx}>{adv}</span>
              ))}
            </div>
          </div>
        )}

        {mostrarErrores && errores.length > 0 && (
          <div className='rounded bg-light-error-container text-light-on-error-container px-gutter-sm py-1.5 font-body text-body-sm flex items-start gap-1.5'>
            <span className='material-symbols-outlined text-[16px] shrink-0 mt-0.5'>
              error
            </span>
            <div className='flex flex-col'>
              {errores.map((err, idx) => (
                <span key={idx}>{err}</span>
              ))}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
