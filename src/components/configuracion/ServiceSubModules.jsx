import {
  crearColaPorDefecto,
  crearDerivacionPorDefecto,
  crearServidorIndividualPorDefecto,
  crearTipoSolicitudPorDefecto,
} from '../../utils/simulationConfigSchema';
import DistributionFieldGroup from './DistributionFieldGroup';

/**
 * Panel de configuración de Colas y Disciplina dentro del modal unificado de servicio.
 */
export function ColasSubModule({ draft, unidadTiempo, onChangeDraft }) {
  const sinLlegadas = draft.llegadas?.distribucion === 'ninguna';
  const colas = draft.colas || [];
  const sumaPct = colas.reduce(
    (acc, c) => acc + (Number(c.porcentaje_clientes) || 0),
    0,
  );

  const actualizarCola = (colaId, patch) => {
    onChangeDraft({
      ...draft,
      colas: colas.map((c) => (c.id === colaId ? { ...c, ...patch } : c)),
    });
  };

  return (
    <div className='flex flex-col gap-gutter-md'>
      <div className='flex flex-wrap items-center justify-between gap-gutter-sm'>
        <div className='flex items-center gap-gutter-sm flex-wrap'>
          <span className='font-label text-label-lg text-light-on-surface'>
            Colas del servicio ({colas.length})
          </span>
          {!sinLlegadas && (
            <span
              className={`px-2 py-0.5 rounded-full font-mono text-label-sm ${
                Math.abs(sumaPct - 100) <= 0.05
                  ? 'bg-success-container text-on-success-container'
                  : 'bg-light-error-container text-light-on-error-container'
              }`}
            >
              Total: {Math.round(sumaPct * 100) / 100}%
            </span>
          )}
        </div>

        <button
          type='button'
          onClick={() =>
            onChangeDraft({
              ...draft,
              colas: [
                ...colas,
                crearColaPorDefecto(colas.length, unidadTiempo, {
                  porcentaje_clientes: sinLlegadas ? 0 : 0,
                }),
              ],
            })
          }
          className='inline-flex items-center gap-1 font-label text-label-md text-light-primary hover:underline'
        >
          <span className='material-symbols-outlined text-[16px]'>add</span>
          <span>Agregar cola</span>
        </button>
      </div>

      {colas.length > 1 && (
        <label className='rounded border border-light-outline-variant/60 bg-light-surface-container-low  px-gutter-md py-gutter-sm flex items-start gap-gutter-sm cursor-pointer'>
          <input
            type='checkbox'
            checked={Boolean(draft.prioridad_preemptiva)}
            onChange={(e) =>
              onChangeDraft({
                ...draft,
                prioridad_preemptiva: e.target.checked,
              })
            }
            className='mt-0.5 rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
          />
          <div>
            <span className='font-label text-label-md text-light-on-surface block'>
              Prioridad preemptiva
            </span>
            <p className='font-body text-body-sm leading-snug text-light-on-surface-variant mt-0.5'>
              Si un cliente llega a una cola de mayor prioridad y todos los
              servidores están ocupados con menor prioridad, pausa al cliente en
              curso guardando su tiempo remanente.
            </p>
          </div>
        </label>
      )}

      {sinLlegadas && (
        <p className='font-body text-body-sm text-light-on-surface-variant bg-light-surface-container-low border border-light-outline-variant/60 rounded px-gutter-md py-gutter-sm'>
          Con &ldquo;Sin llegadas directas&rdquo;, los porcentajes de cola se
          deshabilitan; la cola destino se define desde los servicios de origen
          que derivan hacia aquí.
        </p>
      )}

      <div className='flex flex-col gap-gutter-md'>
        {colas.map((cola, idx) => (
          <div
            key={cola.id}
            className='rounded border border-light-outline-variant bg-light-surface-container-low p-gutter-md flex flex-col gap-gutter-md'
          >
            <div className='grid grid-cols-1 md:grid-cols-[1fr_95px_110px_110px_auto] gap-gutter-sm items-end'>
              <label className='flex flex-col gap-1'>
                <span className='font-label text-label-sm text-light-on-surface-variant'>
                  Nombre de la cola
                </span>
                <input
                  type='text'
                  value={cola.nombre}
                  onChange={(e) =>
                    actualizarCola(cola.id, { nombre: e.target.value })
                  }
                  className='rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary'
                />
              </label>

              <label className='flex flex-col gap-1'>
                <span className='font-label text-label-sm text-light-on-surface-variant'>
                  Prioridad
                </span>
                <input
                  type='number'
                  min={1}
                  value={cola.prioridad}
                  onChange={(e) =>
                    actualizarCola(cola.id, {
                      prioridad:
                        e.target.value === '' ? 1 : Number(e.target.value),
                    })
                  }
                  className='rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1.5 font-mono text-mono-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary'
                />
              </label>

              <label className='flex flex-col gap-1'>
                <span className='font-label text-label-sm text-light-on-surface-variant'>
                  Disciplina
                </span>
                <select
                  value={cola.disciplina}
                  onChange={(e) =>
                    actualizarCola(cola.id, { disciplina: e.target.value })
                  }
                  className='rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary'
                >
                  <option value='FIFO'>FIFO</option>
                  <option value='LIFO'>LIFO</option>
                </select>
              </label>

              <label className='flex flex-col gap-1'>
                <span className='font-label text-label-sm text-light-on-surface-variant'>
                  % Clientes
                </span>
                <div className='relative flex items-center'>
                  <input
                    type='number'
                    min={0}
                    max={100}
                    step='any'
                    disabled={sinLlegadas}
                    value={sinLlegadas ? '' : cola.porcentaje_clientes}
                    placeholder={sinLlegadas ? 'N/A' : '0'}
                    onChange={(e) =>
                      actualizarCola(cola.id, {
                        porcentaje_clientes:
                          e.target.value === '' ? '' : Number(e.target.value),
                      })
                    }
                    className='w-full rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest pl-gutter-sm pr-6 py-1.5 font-mono text-mono-sm text-light-on-surface disabled:bg-light-surface-container-high disabled:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary'
                  />
                  <span className='font-body text-body-sm text-light-outline absolute right-2'>
                    %
                  </span>
                </div>
              </label>

              <button
                type='button'
                disabled={colas.length <= 1}
                onClick={() =>
                  onChangeDraft({
                    ...draft,
                    colas: colas.filter((c) => c.id !== cola.id),
                  })
                }
                aria-label={`Eliminar cola ${idx + 1}`}
                className='h-8 w-8 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-error disabled:opacity-40'
              >
                <span className='material-symbols-outlined text-[18px]'>
                  delete
                </span>
              </button>
            </div>

            <div className='grid grid-cols-1 md:grid-cols-3 gap-gutter-md border-t border-light-outline-variant/60 pt-gutter-sm'>
              {/* Capacidad máxima */}
              <div className='flex flex-col gap-1.5'>
                <label className='inline-flex items-center gap-2 cursor-pointer font-label text-label-sm text-light-on-surface'>
                  <input
                    type='checkbox'
                    checked={Boolean(cola.capacidad_habilitada)}
                    onChange={(e) =>
                      actualizarCola(cola.id, {
                        capacidad_habilitada: e.target.checked,
                      })
                    }
                    className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
                  />
                  <span>Capacidad máxima de cola</span>
                </label>
                {cola.capacidad_habilitada && (
                  <input
                    type='number'
                    min={1}
                    value={cola.capacidad_maxima}
                    onChange={(e) =>
                      actualizarCola(cola.id, {
                        capacidad_maxima:
                          e.target.value === '' ? '' : Number(e.target.value),
                      })
                    }
                    className='rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1.5 font-mono text-mono-sm text-light-on-surface'
                  />
                )}
              </div>

              {/* Tiempo de abandono */}
              <div className='flex flex-col gap-1.5'>
                <label className='inline-flex items-center gap-2 cursor-pointer font-label text-label-sm text-light-on-surface'>
                  <input
                    type='checkbox'
                    checked={Boolean(cola.abandono_habilitado)}
                    onChange={(e) =>
                      actualizarCola(cola.id, {
                        abandono_habilitado: e.target.checked,
                      })
                    }
                    className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
                  />
                  <span>Abandono de cola</span>
                </label>
                {cola.abandono_habilitado && (
                  <DistributionFieldGroup
                    compact
                    value={cola.abandono_dist}
                    unidadTiempo={unidadTiempo}
                    onChange={(dist) =>
                      actualizarCola(cola.id, { abandono_dist: dist })
                    }
                  />
                )}
              </div>

              {/* Tiempo de disconformidad */}
              <div className='flex flex-col gap-1.5'>
                <label className='inline-flex items-center gap-2 cursor-pointer font-label text-label-sm text-light-on-surface'>
                  <input
                    type='checkbox'
                    checked={Boolean(cola.tiempo_disconformidad_habilitado)}
                    onChange={(e) =>
                      actualizarCola(cola.id, {
                        tiempo_disconformidad_habilitado: e.target.checked,
                      })
                    }
                    className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
                  />
                  <span>Umbral de disconformidad</span>
                </label>
                {cola.tiempo_disconformidad_habilitado && (
                  <DistributionFieldGroup
                    compact
                    value={cola.disconformidad_dist}
                    unidadTiempo={unidadTiempo}
                    onChange={(dist) =>
                      actualizarCola(cola.id, { disconformidad_dist: dist })
                    }
                  />
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Panel de configuración de Tipos de Solicitud dentro del modal de servicio.
 */
export function SolicitudesSubModule({ draft, onChangeDraft }) {
  const sols = draft.tipos_solicitud || [];
  const suma = sols.reduce((acc, s) => acc + (Number(s.porcentaje) || 0), 0);

  return (
    <div className='flex flex-col gap-gutter-md'>
      <div className='flex items-center justify-between flex-wrap gap-gutter-sm'>
        <div className='flex flex-row gap-gutter-sm items-center flex-wrap'>
          <span className='inline-flex items-center gap-2 cursor-pointer font-label text-label-lg text-light-on-surface'>
            Tipos de solicitud ({draft.tipos_solicitud.length})
          </span>

          {draft.tipos_solicitud.length > 0 && (
            <span
              className={`px-2 py-0.5 rounded-full font-mono text-label-sm ${
                Math.abs(suma - 100) <= 0.05
                  ? 'bg-success-container text-on-success-container'
                  : 'bg-light-error-container text-light-on-error-container'
              }`}
            >
              Total: {Math.round(suma * 100) / 100}%
            </span>
          )}
        </div>
        <button
          type='button'
          onClick={() =>
            onChangeDraft({
              ...draft,
              tipos_solicitud_habilitado: true,
              tipos_solicitud: [
                ...sols,
                crearTipoSolicitudPorDefecto(sols.length),
              ],
            })
          }
          className='inline-flex items-center gap-1 font-label text-label-md text-light-primary hover:underline'
        >
          <span className='material-symbols-outlined text-[16px]'>add</span>
          <span>Agregar solicitud</span>
        </button>
      </div>

      {!draft.tipos_solicitud.length > 0 ? (
        <p className='font-body text-body-sm text-light-on-surface-variant italic'>
          Todos los clientes se consideran de solicitud única estándar. Activa
          esta opción para modelar trámites con distinta complejidad o
          restricción por servidor.
        </p>
      ) : (
        <>
          <div className='flex flex-col gap-gutter-sm'>
            {sols.map((sol, idx) => (
              <div
                key={sol.id}
                className='grid grid-cols-[1fr_110px_auto] gap-gutter-sm items-center rounded border border-light-outline-variant bg-light-surface-container-low p-gutter-sm'
              >
                <input
                  type='text'
                  value={sol.nombre}
                  placeholder={`Solicitud ${idx + 1}`}
                  onChange={(e) =>
                    onChangeDraft({
                      ...draft,
                      tipos_solicitud: sols.map((x) =>
                        x.id === sol.id ? { ...x, nombre: e.target.value } : x,
                      ),
                    })
                  }
                  className='rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary'
                />
                <div className='relative flex items-center'>
                  <input
                    type='number'
                    min={0}
                    max={100}
                    step='any'
                    value={sol.porcentaje}
                    onChange={(e) =>
                      onChangeDraft({
                        ...draft,
                        tipos_solicitud: sols.map((x) =>
                          x.id === sol.id
                            ? {
                                ...x,
                                porcentaje:
                                  e.target.value === ''
                                    ? ''
                                    : Number(e.target.value),
                              }
                            : x,
                        ),
                      })
                    }
                    className='w-full rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest pl-gutter-sm pr-6 py-1.5 font-mono text-mono-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary'
                  />
                  <span className='font-body text-body-sm text-light-outline absolute right-2'>
                    %
                  </span>
                </div>
                <button
                  type='button'
                  onClick={() => {
                    const restantes = sols.filter((x) => x.id !== sol.id);
                    onChangeDraft({
                      ...draft,
                      tipos_solicitud_habilitado: restantes.length > 0,
                      tipos_solicitud: restantes,
                    });
                  }}
                  className='w-8 h-8 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-error disabled:opacity-40'
                >
                  <span className='material-symbols-outlined text-[18px]'>
                    delete
                  </span>
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Panel de configuración de Servidores (Homogéneos vs Heterogéneos) dentro del modal.
 */
export function ServidoresSubModule({
  draft,
  servidoresPolivalentes = [],
  unidadTiempo,
  onChangeDraft,
}) {
  const srv = draft.servidores || {};
  const modo = srv.modo === 'heterogeneo' ? 'heterogeneo' : 'homogeneo';
  const hets = srv.heterogeneos || [];

  const cambiarModo = (nuevoModo) => {
    if (nuevoModo === modo) return;
    if (nuevoModo === 'heterogeneo' && hets.length === 0) {
      const cantidad = Math.max(1, parseInt(srv.cantidad, 10) || 1);
      const solIds = (draft.tipos_solicitud || []).map((s) => s.id);
      const colaIds = (draft.colas || []).map((c) => c.id);
      const generados = Array.from({ length: cantidad }, (_, i) =>
        crearServidorIndividualPorDefecto(i, unidadTiempo, solIds, colaIds, {
          distribucion_atencion: srv.distribucion_atencion,
        }),
      );
      onChangeDraft({
        ...draft,
        servidores: { ...srv, modo: 'heterogeneo', heterogeneos: generados },
      });
    } else {
      onChangeDraft({
        ...draft,
        servidores: { ...srv, modo: nuevoModo },
      });
    }
  };

  const actualizarHet = (id, patch) => {
    onChangeDraft({
      ...draft,
      servidores: {
        ...srv,
        heterogeneos: hets.map((h) => (h.id === id ? { ...h, ...patch } : h)),
      },
    });
  };

  const toggleId = (arr, id) =>
    arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id];

  const polivalentesCubriendo = servidoresPolivalentes.filter(
    (p) =>
      p.activo !== false &&
      (p.asignaciones || []).some((a) => a.servicio_id === draft.id),
  );

  return (
    <div className='flex flex-col gap-gutter-md'>
      <div className='grid grid-cols-2 p-1 rounded bg-light-surface-container-low border border-light-outline-variant gap-1 max-w-md'>
        <button
          type='button'
          onClick={() => cambiarModo('homogeneo')}
          className={`py-1.5 px-3 rounded-sm font-label text-label-md transition-colors ${
            modo === 'homogeneo'
              ? 'bg-light-surface-container-lowest text-light-primary border border-light-outline-variant/80 shadow-sm'
              : 'text-light-on-surface-variant hover:text-light-on-surface'
          }`}
        >
          Servidores homogéneos
        </button>
        <button
          type='button'
          onClick={() => cambiarModo('heterogeneo')}
          className={`py-1.5 px-3 rounded-sm font-label text-label-md transition-colors ${
            modo === 'heterogeneo'
              ? 'bg-light-surface-container-lowest text-light-primary border border-light-outline-variant/80 shadow-sm'
              : 'text-light-on-surface-variant hover:text-light-on-surface'
          }`}
        >
          Servidores heterogéneos
        </button>
      </div>

      {modo === 'homogeneo' ? (
        <div className='rounded border border-light-outline-variant bg-light-surface-container-low p-gutter-md flex flex-col gap-gutter-md'>
          <div className='grid grid-cols-1 md:grid-cols-[160px_1fr] gap-gutter-md items-start'>
            <label className='flex flex-col gap-gutter-sm'>
              <span className='font-label text-label-md text-light-on-surface-variant'>
                Cantidad de servidores
              </span>
              <input
                type='number'
                min={0}
                value={srv.cantidad}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    servidores: {
                      ...srv,
                      cantidad:
                        e.target.value === '' ? '' : Number(e.target.value),
                    },
                  })
                }
                className='rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1.5 font-mono text-mono-sm tabular-nums text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary'
              />
            </label>

            {!(
              srv.usar_tiempo_por_solicitud &&
              draft.tipos_solicitud_habilitado &&
              (draft.tipos_solicitud || []).length > 0
            ) && (
              <DistributionFieldGroup
                mostrarTasaEquivalente
                label='Tiempo de atención por cliente'
                value={srv.distribucion_atencion}
                unidadTiempo={unidadTiempo}
                onChange={(dist) =>
                  onChangeDraft({
                    ...draft,
                    servidores: { ...srv, distribucion_atencion: dist },
                  })
                }
              />
            )}
          </div>

          {draft.tipos_solicitud_habilitado &&
            (draft.tipos_solicitud || []).length > 0 && (
              <>
                <label className='inline-flex items-center gap-2 cursor-pointer font-label text-label-sm text-light-on-surface'>
                  <input
                    type='checkbox'
                    checked={Boolean(srv.usar_tiempo_por_solicitud)}
                    onChange={(e) => {
                      const activar = e.target.checked;
                      const nuevosTiempos = {
                        ...(srv.tiempos_por_solicitud || {}),
                      };
                      if (activar) {
                        draft.tipos_solicitud.forEach((sol) => {
                          if (!nuevosTiempos[sol.id]) {
                            nuevosTiempos[sol.id] = {
                              ...srv.distribucion_atencion,
                              params: {
                                ...(srv.distribucion_atencion?.params || {}),
                              },
                            };
                          }
                        });
                      }
                      onChangeDraft({
                        ...draft,
                        servidores: {
                          ...srv,
                          usar_tiempo_por_solicitud: activar,
                          tiempos_por_solicitud: nuevosTiempos,
                        },
                      });
                    }}
                    className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
                  />
                  <span>
                    Configurar tiempo de atención específico por tipo de
                    solicitud
                  </span>
                </label>

                {srv.usar_tiempo_por_solicitud && (
                  <div className='flex flex-col gap-gutter-sm pl-gutter-md border-l-2 border-light-primary/30'>
                    {draft.tipos_solicitud.map((sol) => (
                      <DistributionFieldGroup
                        key={sol.id}
                        compact
                        label={`Atención · ${sol.nombre}`}
                        value={
                          srv.tiempos_por_solicitud?.[sol.id] ||
                          srv.distribucion_atencion
                        }
                        unidadTiempo={unidadTiempo}
                        onChange={(dist) =>
                          onChangeDraft({
                            ...draft,
                            servidores: {
                              ...srv,
                              tiempos_por_solicitud: {
                                ...(srv.tiempos_por_solicitud || {}),
                                [sol.id]: dist,
                              },
                            },
                          })
                        }
                      />
                    ))}
                  </div>
                )}
              </>
            )}
        </div>
      ) : (
        <div className='flex flex-col gap-gutter-md'>
          <div className='flex justify-end'>
            <button
              type='button'
              onClick={() =>
                onChangeDraft({
                  ...draft,
                  servidores: {
                    ...srv,
                    heterogeneos: [
                      ...hets,
                      crearServidorIndividualPorDefecto(
                        hets.length,
                        unidadTiempo,
                        (draft.tipos_solicitud || []).map((s) => s.id),
                        (draft.colas || []).map((c) => c.id),
                      ),
                    ],
                  },
                })
              }
              className='inline-flex items-center gap-1 font-label text-label-md text-light-primary hover:underline'
            >
              <span className='material-symbols-outlined text-[16px]'>add</span>
              <span>Agregar servidor</span>
            </button>
          </div>

          {hets.map((h) => (
            <div
              key={h.id}
              className='rounded border border-light-outline-variant bg-light-surface-container-low p-gutter-md flex flex-col gap-gutter-md'
            >
              <div className='flex items-center justify-between gap-gutter-sm'>
                <input
                  type='text'
                  value={h.nombre}
                  onChange={(e) =>
                    actualizarHet(h.id, { nombre: e.target.value })
                  }
                  className='flex-1 rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1.5 font-label text-label-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary'
                />
                <button
                  type='button'
                  disabled={
                    hets.length <= 1 && polivalentesCubriendo.length === 0
                  }
                  onClick={() =>
                    onChangeDraft({
                      ...draft,
                      servidores: {
                        ...srv,
                        heterogeneos: hets.filter((x) => x.id !== h.id),
                      },
                    })
                  }
                  className='h-8 w-8 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-error disabled:opacity-40'
                >
                  <span className='material-symbols-outlined text-[18px]'>
                    delete
                  </span>
                </button>
              </div>

              {draft.colas.length > 1 && (
                <div className='flex flex-col gap-1'>
                  <label className='inline-flex items-center gap-2 cursor-pointer font-label text-label-sm text-light-on-surface'>
                    <input
                      type='checkbox'
                      checked={Boolean(h.capacidad_colas_habilitada)}
                      onChange={(e) =>
                        actualizarHet(h.id, {
                          capacidad_colas_habilitada: e.target.checked,
                        })
                      }
                      className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
                    />
                    <span>Restringir colas que atiende este servidor</span>
                  </label>
                  {h.capacidad_colas_habilitada && (
                    <div className='flex flex-wrap gap-x-gutter-lg gap-y-1 pl-gutter-md border-l-2 border-light-primary/30'>
                      {draft.colas.map((cola) => (
                        <label
                          key={cola.id}
                          className='inline-flex items-center gap-1.5 cursor-pointer font-body text-body-sm text-light-on-surface'
                        >
                          <input
                            type='checkbox'
                            checked={(h.colas_asignadas_ids || []).includes(
                              cola.id,
                            )}
                            onChange={() =>
                              actualizarHet(h.id, {
                                colas_asignadas_ids: toggleId(
                                  h.colas_asignadas_ids || [],
                                  cola.id,
                                ),
                              })
                            }
                            className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
                          />
                          <span>{cola.nombre}</span>
                        </label>
                      ))}
                    </div>
                  )}
                  {hets.length === 1 &&
                    polivalentesCubriendo.length === 0 &&
                    h.capacidad_colas_habilitada &&
                    draft.colas.some(
                      (c) => !(h.colas_asignadas_ids || []).includes(c.id),
                    ) && (
                      <p className='font-body text-body-sm text-light-error'>
                        Al ser el único servidor del servicio, debe cubrir todas
                        las colas.
                      </p>
                    )}
                </div>
              )}

              {draft.tipos_solicitud_habilitado &&
                draft.tipos_solicitud.length > 0 && (
                  <div className='flex flex-col gap-1'>
                    <span className='font-label text-label-sm text-light-on-surface-variant'>
                      Solicitudes que atiende:
                    </span>
                    <div className='flex flex-wrap gap-x-gutter-lg gap-y-1'>
                      {draft.tipos_solicitud.map((sol) => (
                        <label
                          key={sol.id}
                          className='inline-flex items-center gap-1.5 cursor-pointer font-body text-body-sm text-light-on-surface'
                        >
                          <input
                            type='checkbox'
                            checked={(
                              h.tipos_solicitud_habilitados_ids || []
                            ).includes(sol.id)}
                            onChange={() =>
                              actualizarHet(h.id, {
                                tipos_solicitud_habilitados_ids: toggleId(
                                  h.tipos_solicitud_habilitados_ids || [],
                                  sol.id,
                                ),
                              })
                            }
                            className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
                          />
                          <span>{sol.nombre}</span>
                        </label>
                      ))}
                    </div>
                    {hets.length === 1 &&
                      polivalentesCubriendo.length === 0 &&
                      draft.tipos_solicitud.some(
                        (s) =>
                          !(h.tipos_solicitud_habilitados_ids || []).includes(
                            s.id,
                          ),
                      ) && (
                        <p className='font-body text-body-sm text-light-error'>
                          Al ser el único servidor del servicio, debe cubrir
                          todos los tipos de solicitud.
                        </p>
                      )}

                    <label
                      className={`inline-flex items-center gap-2 mt-1 ${h.tipos_solicitud_habilitados_ids.length === 0 ? 'cursor-not-allowed' : 'cursor-pointer'} font-label text-label-sm text-light-on-surface`}
                    >
                      <input
                        type='checkbox'
                        disabled={
                          h.tipos_solicitud_habilitados_ids.length === 0
                        }
                        checked={
                          Boolean(h.usar_tiempo_por_solicitud) &&
                          h.tipos_solicitud_habilitados_ids.length !== 0
                        }
                        onChange={(e) => {
                          const activar = e.target.checked;
                          const nuevosTiempos = {
                            ...(h.tiempos_por_solicitud || {}),
                          };
                          if (activar) {
                            (h.tipos_solicitud_habilitados_ids || []).forEach(
                              (solId) => {
                                if (!nuevosTiempos[solId]) {
                                  nuevosTiempos[solId] = {
                                    ...h.distribucion_atencion,
                                    params: {
                                      ...(h.distribucion_atencion?.params ||
                                        {}),
                                    },
                                  };
                                }
                              },
                            );
                          }
                          actualizarHet(h.id, {
                            usar_tiempo_por_solicitud: activar,
                            tiempos_por_solicitud: nuevosTiempos,
                          });
                        }}
                        className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
                      />
                      <span>
                        Configurar tiempo de atención específico por tipo de
                        solicitud
                      </span>
                    </label>
                  </div>
                )}

              {h.usar_tiempo_por_solicitud &&
              draft.tipos_solicitud_habilitado ? (
                <div className='flex flex-col gap-gutter-sm pl-gutter-md border-l-2 border-light-primary/30'>
                  {draft.tipos_solicitud
                    .filter((sol) =>
                      (h.tipos_solicitud_habilitados_ids || []).includes(
                        sol.id,
                      ),
                    )
                    .map((sol) => (
                      <DistributionFieldGroup
                        key={sol.id}
                        compact
                        label={`Atención · ${sol.nombre}`}
                        value={
                          h.tiempos_por_solicitud?.[sol.id] ||
                          h.distribucion_atencion
                        }
                        unidadTiempo={unidadTiempo}
                        onChange={(dist) =>
                          actualizarHet(h.id, {
                            tiempos_por_solicitud: {
                              ...(h.tiempos_por_solicitud || {}),
                              [sol.id]: dist,
                            },
                          })
                        }
                      />
                    ))}
                </div>
              ) : (
                <DistributionFieldGroup
                  compact
                  mostrarTasaEquivalente
                  label='Tiempo de atención del servidor'
                  value={h.distribucion_atencion}
                  unidadTiempo={unidadTiempo}
                  onChange={(dist) =>
                    actualizarHet(h.id, { distribucion_atencion: dist })
                  }
                />
              )}
            </div>
          ))}
        </div>
      )}

      {polivalentesCubriendo.length > 0 && (
        <div className='rounded border border-light-primary/30 bg-light-primary-tint/40  px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface'>
          Servidores polivalentes de refuerzo asignados a este servicio:{' '}
          <strong>
            {polivalentesCubriendo.map((p) => p.nombre).join(', ')}
          </strong>
        </div>
      )}
    </div>
  );
}

/**
 * Panel de configuración de Derivaciones Subsiguientes (permite auto-derivación y ruteo de colas).
 */
export function DerivacionesSubModule({
  draft,
  todosLosServicios = [],
  onChangeDraft,
}) {
  const derivaciones = draft.servicios_subsiguientes || [];
  const sumaProb = derivaciones.reduce(
    (acc, d) => acc + (Number(d.probabilidad) || 0),
    0,
  );
  const opcionesServicios = [
    draft,
    ...todosLosServicios.filter((s) => s.id !== draft.id),
  ];

  const actualizarDer = (id, patch) => {
    onChangeDraft({
      ...draft,
      servicios_subsiguientes: derivaciones.map((d) =>
        d.id === id ? { ...d, ...patch } : d,
      ),
    });
  };

  return (
    <div className='flex flex-col gap-gutter-md'>
      <div className='flex flex-wrap items-center justify-between gap-gutter-sm'>
        <div className='flex items-center gap-gutter-sm'>
          <span className='font-label text-label-lg text-light-on-surface'>
            Derivación tras finalizar atención
          </span>
          <span className='px-2 py-0.5 rounded-full bg-light-surface-container-high font-mono text-label-sm text-light-on-surface'>
            Salen del sistema:{' '}
            {Math.max(0, Math.round((100 - sumaProb) * 100) / 100)}%
          </span>
        </div>

        <button
          type='button'
          onClick={() => {
            const primerDestino =
              opcionesServicios.find((s) => s.id !== draft.id) || draft;
            onChangeDraft({
              ...draft,
              servicios_subsiguientes: [
                ...derivaciones,
                crearDerivacionPorDefecto({
                  servicio_destino_id: primerDestino.id,
                  cola_destino_id: primerDestino.colas?.[0]?.id || '',
                }),
              ],
            });
          }}
          className='inline-flex items-center gap-1 font-label text-label-md text-light-primary hover:underline'
        >
          <span className='material-symbols-outlined text-[16px]'>add</span>
          <span>Agregar derivación</span>
        </button>
      </div>

      {derivaciones.length === 0 ? (
        <p className='font-body text-body-sm text-light-on-surface-variant italic'>
          El 100% de los clientes sale del sistema al terminar la atención.
        </p>
      ) : (
        derivaciones.map((der) => {
          const destino = opcionesServicios.find(
            (s) => s.id === der.servicio_destino_id,
          );
          const colasDestino = destino?.colas || [];
          return (
            <div
              key={der.id}
              className='rounded border border-light-outline-variant bg-light-surface-container-low p-gutter-md flex flex-col gap-gutter-sm'
            >
              <div className='grid grid-cols-1 md:grid-cols-[1fr_120px_auto] gap-gutter-sm items-end'>
                <label className='flex flex-col gap-1'>
                  <span className='font-label text-label-sm text-light-on-surface-variant'>
                    Servicio de destino
                  </span>
                  <select
                    value={der.servicio_destino_id}
                    onChange={(e) => {
                      const dest = opcionesServicios.find(
                        (s) => s.id === e.target.value,
                      );
                      actualizarDer(der.id, {
                        servicio_destino_id: e.target.value,
                        cola_destino_id: dest?.colas?.[0]?.id || '',
                        distribucion_colas: {},
                      });
                    }}
                    className='rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1.5 font-body text-body-sm text-light-on-surface'
                  >
                    <option value=''>Selecciona servicio...</option>
                    {opcionesServicios.map((s) => (
                      <option
                        key={s.id}
                        value={s.id}
                      >
                        {s.nombre}
                        {s.id === draft.id ? ' (Este mismo servicio)' : ''}
                      </option>
                    ))}
                  </select>
                </label>

                <label className='flex flex-col gap-1'>
                  <span className='font-label text-label-sm text-light-on-surface-variant'>
                    Probabilidad %
                  </span>
                  <div className='relative flex items-center'>
                    <input
                      type='number'
                      min={0}
                      max={100}
                      step='any'
                      value={der.probabilidad}
                      onChange={(e) =>
                        actualizarDer(der.id, {
                          probabilidad:
                            e.target.value === '' ? '' : Number(e.target.value),
                        })
                      }
                      className='w-full rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest pl-gutter-sm pr-6 py-1.5 font-mono text-mono-sm text-light-on-surface'
                    />
                    <span className='font-body text-body-sm text-light-outline absolute right-2'>
                      %
                    </span>
                  </div>
                </label>

                <button
                  type='button'
                  onClick={() =>
                    onChangeDraft({
                      ...draft,
                      servicios_subsiguientes: derivaciones.filter(
                        (d) => d.id !== der.id,
                      ),
                    })
                  }
                  className='w-8 h-8 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-error'
                >
                  <span className='material-symbols-outlined text-[18px]'>
                    delete
                  </span>
                </button>
              </div>

              {destino && colasDestino.length > 1 && (
                <div className='border-t border-light-outline-variant/60 pt-gutter-sm flex flex-col gap-gutter-xs'>
                  <div className='flex flex-wrap items-center gap-gutter-md'>
                    <span className='font-label text-label-sm text-light-on-surface-variant'>
                      Ruteo en colas de &ldquo;{destino.nombre}&rdquo;:
                    </span>
                    <label className='inline-flex items-center gap-1.5 font-body text-body-sm cursor-pointer'>
                      <input
                        className='text-light-primary focus:ring-light-primary'
                        type='radio'
                        name={`ruteo-${der.id}`}
                        checked={der.modo_ruteo_colas !== 'distribucion'}
                        onChange={() =>
                          actualizarDer(der.id, {
                            modo_ruteo_colas: 'especifica',
                            cola_destino_id:
                              der.cola_destino_id || colasDestino[0].id,
                          })
                        }
                      />
                      <span>Cola específica</span>
                    </label>
                    <label className='inline-flex items-center gap-1.5 font-body text-body-sm cursor-pointer'>
                      <input
                        className='text-light-primary focus:ring-light-primary'
                        type='radio'
                        name={`ruteo-${der.id}`}
                        checked={der.modo_ruteo_colas === 'distribucion'}
                        onChange={() => {
                          const distInit = {};
                          const eq = Math.floor(100 / colasDestino.length);
                          colasDestino.forEach((c, cIdx) => {
                            distInit[c.id] =
                              cIdx === 0
                                ? 100 - eq * (colasDestino.length - 1)
                                : eq;
                          });
                          actualizarDer(der.id, {
                            modo_ruteo_colas: 'distribucion',
                            distribucion_colas: distInit,
                          });
                        }}
                      />
                      <span>Distribuir por porcentaje</span>
                    </label>
                  </div>

                  {der.modo_ruteo_colas !== 'distribucion' ? (
                    <select
                      value={der.cola_destino_id || colasDestino[0].id}
                      onChange={(e) =>
                        actualizarDer(der.id, {
                          cola_destino_id: e.target.value,
                        })
                      }
                      className='max-w-sm rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1.5 font-body text-body-sm text-light-on-surface'
                    >
                      {colasDestino.map((c) => (
                        <option
                          key={c.id}
                          value={c.id}
                        >
                          {c.nombre} (P{c.prioridad})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className='grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-gutter-sm'>
                      {colasDestino.map((c) => (
                        <label
                          key={c.id}
                          className='flex items-center justify-between gap-2 rounded border border-light-outline-variant/60 bg-light-surface-container-lowest px-2 py-1 font-body text-body-sm'
                        >
                          <span className='truncate'>{c.nombre}</span>
                          <input
                            type='number'
                            min={0}
                            max={100}
                            value={der.distribucion_colas?.[c.id] ?? 0}
                            onChange={(e) =>
                              actualizarDer(der.id, {
                                distribucion_colas: {
                                  ...(der.distribucion_colas || {}),
                                  [c.id]:
                                    e.target.value === ''
                                      ? ''
                                      : Number(e.target.value),
                                },
                              })
                            }
                            className='w-16 rounded border border-light-outline-variant px-1.5 py-0.5 font-mono text-mono-sm text-right'
                          />
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
