import {
  contarServidoresDedicados,
  crearAsignacionPolivalentePorDefecto,
} from '../../utils/simulationConfigSchema';
import DistributionFieldGroup from './DistributionFieldGroup';
import InterruptionListEditor from './InterruptionListEditor';

/**
 * Sección para gestionar Servidores Polivalentes: recursos móviles compartidos
 * entre múltiples servicios con prioridad de asignación, tiempos de traslado,
 * atención condicional por solicitud e interrupciones parciales o totales.
 */
export default function MultitaskServersSection({
  servidoresPolivalentes = [],
  servicios = [],
  unidadTiempo = 'horas',
  onAgregarPolivalente,
  onActualizarPolivalente,
  onEliminarPolivalente,
}) {
  const handleToggleServicioLista = (asig, campo, valId, onUpdateAsig) => {
    const actual = asig[campo] || [];
    const existe = actual.includes(valId);
    const nueva = existe
      ? actual.filter((id) => id !== valId)
      : [...actual, valId];
    onUpdateAsig({ ...asig, [campo]: nueva });
  };

  const contarAsignacionesTotalesAServicio = (srvId) =>
    servidoresPolivalentes.reduce(
      (acc, p) =>
        p.activo === false
          ? acc
          : acc +
            (p.asignaciones || []).filter((a) => a.servicio_id === srvId)
              .length,
      0,
    );

  const esUnicaCoberturaSinDedicados = (srvId) => {
    if (!srvId) return false;
    const srv = servicios.find((s) => s.id === srvId);
    if (!srv) return false;
    return (
      contarServidoresDedicados(srv) === 0 &&
      contarAsignacionesTotalesAServicio(srvId) <= 1
    );
  };

  const obtenerServicioBloqueanteEliminarPol = (pol) => {
    const ids = new Set(
      (pol.asignaciones || []).map((a) => a.servicio_id).filter(Boolean),
    );
    for (const srvId of ids) {
      const srv = servicios.find((s) => s.id === srvId);
      if (!srv || contarServidoresDedicados(srv) > 0) continue;
      const cubiertoPorOtro = servidoresPolivalentes.some(
        (p) =>
          p.id !== pol.id &&
          p.activo !== false &&
          (p.asignaciones || []).some((a) => a.servicio_id === srvId),
      );
      if (!cubiertoPorOtro) return srv.nombre;
    }
    return null;
  };

  return (
    <section
      aria-labelledby='polivalent-section-title'
      className='flex flex-col gap-gutter-lg'
    >
      <div className='flex flex-wrap items-center justify-between gap-gutter-md'>
        <div className='flex items-center gap-gutter-sm'>
          <div>
            <h2
              id='polivalent-section-title'
              className='font-title text-title-lg text-light-on-surface'
            >
              Servidores Polivalentes{' '}
              <span className='ml-1 px-2.5 py-0.5 rounded-full bg-light-surface-container-high text-light-on-surface font-mono text-label-md'>
                {servidoresPolivalentes.length}
              </span>
            </h2>
            <p className='font-body text-body-md text-light-on-surface-variant'>
              Recursos flexibles de respaldo que atienden múltiples servicios
              según prioridad y tiempo de traslado
            </p>
          </div>
        </div>

        <button
          type='button'
          onClick={onAgregarPolivalente}
          disabled={servicios.length === 0}
          className='inline-flex items-center gap-1 font-label text-label-md text-light-primary hover:underline'
        >
          <span className='material-symbols-outlined text-[18px]'>add</span>
          <span>Agregar Servidor Polivalente</span>
        </button>
      </div>

      {servidoresPolivalentes.length === 0 ? (
        <div className='bg-white rounded border border-dashed border-light-outline-variant bg-light-surface-container-low/60 px-gutter-xl py-gutter-lg text-center'>
          <p className='font-body text-body-md text-light-on-surface-variant'>
            No hay servidores polivalentes configurados. Agrega uno si deseas
            compartir un servidor de refuerzo entre varios servicios.
          </p>
        </div>
      ) : (
        <div className='flex flex-col gap-gutter-lg'>
          {servidoresPolivalentes.map((pol) => {
            const serviciosAsignados = (pol.asignaciones || [])
              .map((a) => servicios.find((s) => s.id === a.servicio_id))
              .filter(Boolean);

            const updateAsig = (asigActualizada) => {
              onActualizarPolivalente({
                ...pol,
                asignaciones: pol.asignaciones.map((a) =>
                  a.id === asigActualizada.id ? asigActualizada : a,
                ),
              });
            };

            return (
              <article
                key={pol.id}
                className='bg-light-surface-container-lowest border-[1.5px] border-light-outline-variant rounded p-gutter-xl shadow-[0_2px_6px_rgba(0,67,82,0.05)] flex flex-col gap-gutter-lg'
              >
                {/* Header del polivalente */}
                <div className='flex flex-wrap items-center justify-between gap-gutter-md border-b border-light-surface-container-high pb-gutter-md'>
                  <div className='flex items-center gap-gutter-sm flex-1 min-w-[220px]'>
                    <span className='material-symbols-outlined text-[20px] text-light-secondary'>
                      transfer_within_a_station
                    </span>
                    <input
                      type='text'
                      value={pol.nombre}
                      aria-label='Nombre del servidor polivalente'
                      onChange={(e) =>
                        onActualizarPolivalente({
                          ...pol,
                          nombre: e.target.value,
                        })
                      }
                      className='flex-1 rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary'
                    />
                  </div>

                  <div className='flex items-center gap-gutter-md'>
                    {/* <label className='inline-flex items-center gap-2 cursor-pointer font-label text-label-md text-light-on-surface'>
                      <input
                        type='checkbox'
                        checked={pol.activo !== false}
                        onChange={(e) =>
                          onActualizarPolivalente({
                            ...pol,
                            activo: e.target.checked,
                          })
                        }
                        className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
                      />
                      <span>Activo</span>
                    </label> */}

                    {(() => {
                      const srvBloqueante =
                        obtenerServicioBloqueanteEliminarPol(pol);
                      return (
                        <button
                          type='button'
                          disabled={Boolean(srvBloqueante)}
                          title={
                            srvBloqueante
                              ? `No se puede eliminar: "${srvBloqueante}" no tiene servidores dedicados.`
                              : `Eliminar ${pol.nombre}`
                          }
                          onClick={() => onEliminarPolivalente(pol.id)}
                          aria-label={`Eliminar ${pol.nombre}`}
                          className='inline-flex items-center justify-center w-8 h-8 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-error hover:border-light-error/40 hover:bg-light-error-container transition-colors disabled:opacity-40 disabled:cursor-not-allowed'
                        >
                          <span className='material-symbols-outlined text-[18px]'>
                            delete
                          </span>
                        </button>
                      );
                    })()}
                  </div>
                </div>

                {/* Tiempo de traslado */}
                <div className='rounded border border-light-outline-variant/60 bg-light-surface-container-low p-gutter-md flex flex-col gap-gutter-sm'>
                  <label className='inline-flex items-center gap-2 cursor-pointer font-label text-label-md text-light-on-surface'>
                    <input
                      type='checkbox'
                      checked={Boolean(pol.tiempo_traslado_habilitado)}
                      onChange={(e) =>
                        onActualizarPolivalente({
                          ...pol,
                          tiempo_traslado_habilitado: e.target.checked,
                        })
                      }
                      className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
                    />
                    <span>
                      Aplicar tiempo de traslado al cambiar de un servicio a
                      otro distinto
                    </span>
                  </label>

                  {pol.tiempo_traslado_habilitado && (
                    <DistributionFieldGroup
                      compact
                      label='Distribución de tiempo de traslado'
                      value={pol.distribucion_traslado}
                      unidadTiempo={unidadTiempo}
                      onChange={(dist) =>
                        onActualizarPolivalente({
                          ...pol,
                          distribucion_traslado: dist,
                        })
                      }
                    />
                  )}
                </div>

                {/* Asignaciones de servicios */}
                <div className='flex flex-col gap-gutter-md'>
                  <div className='flex items-center justify-between'>
                    <h3 className='font-label text-label-lg text-light-on-surface'>
                      Servicios asignados
                    </h3>
                    <button
                      type='button'
                      onClick={() => {
                        const asignadosIds = new Set(
                          pol.asignaciones.map((a) => a.servicio_id),
                        );
                        const siguiente =
                          servicios.find((s) => !asignadosIds.has(s.id)) ||
                          servicios[0];
                        if (!siguiente) return;
                        onActualizarPolivalente({
                          ...pol,
                          asignaciones: [
                            ...pol.asignaciones,
                            crearAsignacionPolivalentePorDefecto(
                              siguiente.id,
                              unidadTiempo,
                              pol.asignaciones.length + 1,
                              {
                                colas_ids: (siguiente.colas || []).map(
                                  (c) => c.id,
                                ),
                                tipos_solicitud_ids: (
                                  siguiente.tipos_solicitud || []
                                ).map((s) => s.id),
                              },
                            ),
                          ],
                        });
                      }}
                      className='inline-flex items-center gap-1 font-label text-label-md text-light-primary hover:underline'
                    >
                      <span className='material-symbols-outlined text-[16px]'>
                        add
                      </span>
                      <span>Asignar servicio</span>
                    </button>
                  </div>

                  {pol.asignaciones.length > 1 && (
                    <label className='rounded border border-light-primary/30 bg-light-primary-tint/40 px-gutter-md py-gutter-sm flex items-start gap-gutter-sm cursor-pointer'>
                      <input
                        type='checkbox'
                        checked={Boolean(pol.prioridad_preemptiva)}
                        onChange={(e) =>
                          onActualizarPolivalente({
                            ...pol,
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
                          Si un cliente llega a un servicio de mayor prioridad y
                          el servidor está ocupado en un servicio de menor
                          prioridad, pausa al cliente en curso guardando su
                          tiempo remanente.
                        </p>
                      </div>
                    </label>
                  )}

                  {pol.asignaciones.length === 0 ? (
                    <p className='font-body text-body-sm text-light-on-surface-variant italic'>
                      Agrega al menos un servicio para definir qué colas y
                      solicitudes atiende este polivalente.
                    </p>
                  ) : (
                    pol.asignaciones.map((asig) => {
                      const srvObj = servicios.find(
                        (s) => s.id === asig.servicio_id,
                      );
                      const esUnicaCobertura = esUnicaCoberturaSinDedicados(
                        asig.servicio_id,
                      );
                      return (
                        <div
                          key={asig.id}
                          className='rounded border border-light-outline-variant bg-light-surface-container-low p-gutter-md flex flex-col gap-gutter-md'
                        >
                          <div className='grid grid-cols-1 md:grid-cols-[1fr_130px_auto] gap-gutter-sm items-end'>
                            <label className='flex flex-col gap-1'>
                              <span className='font-label text-label-md text-light-on-surface-variant'>
                                Servicio
                              </span>
                              <select
                                value={asig.servicio_id}
                                disabled={esUnicaCobertura}
                                title={
                                  esUnicaCobertura
                                    ? 'Este servicio no tiene servidores dedicados; agrega uno antes de cambiar esta asignación.'
                                    : undefined
                                }
                                onChange={(e) => {
                                  const nuevoSrv = servicios.find(
                                    (s) => s.id === e.target.value,
                                  );
                                  updateAsig({
                                    ...asig,
                                    servicio_id: e.target.value,
                                    colas_ids: (nuevoSrv?.colas || []).map(
                                      (c) => c.id,
                                    ),
                                    tipos_solicitud_ids: (
                                      nuevoSrv?.tipos_solicitud || []
                                    ).map((s) => s.id),
                                    tiempos_por_solicitud: {},
                                  });
                                }}
                                className='rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary disabled:opacity-60 disabled:cursor-not-allowed'
                              >
                                <option value=''>
                                  Selecciona un servicio...
                                </option>
                                {servicios.map((s) => (
                                  <option
                                    key={s.id}
                                    value={s.id}
                                  >
                                    {s.nombre}
                                  </option>
                                ))}
                              </select>
                            </label>

                            <label className='flex flex-col gap-1'>
                              <span className='font-label text-label-md text-light-on-surface-variant'>
                                Prioridad (1 = máx.)
                              </span>
                              <input
                                type='number'
                                min='1'
                                value={asig.prioridad}
                                onChange={(e) =>
                                  updateAsig({
                                    ...asig,
                                    prioridad:
                                      e.target.value === ''
                                        ? 1
                                        : Number(e.target.value),
                                  })
                                }
                                className='rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1.5 font-mono text-mono-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary'
                              />
                            </label>

                            <button
                              type='button'
                              disabled={esUnicaCobertura}
                              title={
                                esUnicaCobertura
                                  ? 'No se puede quitar: este servicio no tiene servidores dedicados.'
                                  : 'Quitar asignación'
                              }
                              onClick={() =>
                                onActualizarPolivalente({
                                  ...pol,
                                  asignaciones: pol.asignaciones.filter(
                                    (a) => a.id !== asig.id,
                                  ),
                                })
                              }
                              aria-label='Quitar asignación'
                              className='w-8 h-8 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-error disabled:opacity-40 disabled:cursor-not-allowed'
                            >
                              <span className='material-symbols-outlined text-[18px]'>
                                delete
                              </span>
                            </button>
                          </div>
                          {esUnicaCobertura && (
                            <p className='font-body text-body-sm text-on-warning-container bg-warning-container rounded px-gutter-sm py-1'>
                              Única cobertura para este servicio. Agrega un
                              servidor dedicado antes de quitar o cambiar esta
                              asignación.
                            </p>
                          )}

                          {srvObj && (
                            <>
                              {srvObj.colas.length > 1 && (
                                <div>
                                  <span className='font-label text-label-md text-light-on-surface-variant block mb-1'>
                                    Colas que atiende:
                                  </span>
                                  <div className='flex flex-wrap gap-x-gutter-lg gap-y-1'>
                                    {srvObj.colas.map((cola) => (
                                      <label
                                        key={cola.id}
                                        className='inline-flex items-center gap-1.5 cursor-pointer font-body text-body-sm text-light-on-surface'
                                      >
                                        <input
                                          type='checkbox'
                                          checked={(
                                            asig.colas_ids || []
                                          ).includes(cola.id)}
                                          onChange={() =>
                                            handleToggleServicioLista(
                                              asig,
                                              'colas_ids',
                                              cola.id,
                                              updateAsig,
                                            )
                                          }
                                          className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
                                        />
                                        <span>{cola.nombre}</span>
                                      </label>
                                    ))}
                                  </div>
                                  {(asig.colas_ids || []).length === 0 ? (
                                    <p className='font-body text-body-sm text-light-error mt-1'>
                                      Selecciona al menos una cola.
                                    </p>
                                  ) : (
                                    esUnicaCobertura &&
                                    srvObj.colas.some(
                                      (c) =>
                                        !(asig.colas_ids || []).includes(c.id),
                                    ) && (
                                      <p className='font-body text-body-sm text-light-error mt-1'>
                                        Al ser el único servidor del servicio,
                                        debe cubrir todas las colas.
                                      </p>
                                    )
                                  )}
                                </div>
                              )}

                              {srvObj.tipos_solicitud_habilitado &&
                                srvObj.tipos_solicitud.length > 0 && (
                                  <div className='flex flex-col gap-gutter-xs'>
                                    <span className='font-label text-label-md text-light-on-surface-variant block'>
                                      Solicitudes que atiende:
                                    </span>
                                    <div className='flex flex-wrap gap-x-gutter-lg gap-y-1'>
                                      {srvObj.tipos_solicitud.map((sol) => (
                                        <label
                                          key={sol.id}
                                          className='inline-flex items-center gap-1.5 cursor-pointer font-body text-body-sm text-light-on-surface'
                                        >
                                          <input
                                            type='checkbox'
                                            checked={(
                                              asig.tipos_solicitud_ids || []
                                            ).includes(sol.id)}
                                            onChange={() =>
                                              handleToggleServicioLista(
                                                asig,
                                                'tipos_solicitud_ids',
                                                sol.id,
                                                updateAsig,
                                              )
                                            }
                                            className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
                                          />
                                          <span>{sol.nombre}</span>
                                        </label>
                                      ))}
                                    </div>
                                    {(asig.tipos_solicitud_ids || []).length ===
                                    0 ? (
                                      <p className='font-body text-body-sm text-light-error'>
                                        Selecciona al menos un tipo de
                                        solicitud.
                                      </p>
                                    ) : (
                                      esUnicaCobertura &&
                                      srvObj.tipos_solicitud.some(
                                        (s) =>
                                          !(
                                            asig.tipos_solicitud_ids || []
                                          ).includes(s.id),
                                      ) && (
                                        <p className='font-body text-body-sm text-light-error'>
                                          Al ser el único servidor del servicio,
                                          debe cubrir todos los tipos de
                                          solicitud.
                                        </p>
                                      )
                                    )}

                                    <label
                                      className={`inline-flex items-center gap-2 mt-1 ${(asig.tipos_solicitud_ids || []).length === 0 ? 'cursor-not-allowed' : 'cursor-pointer'} font-label text-label-sm text-light-on-surface`}
                                    >
                                      <input
                                        type='checkbox'
                                        disabled={
                                          (asig.tipos_solicitud_ids || [])
                                            .length === 0
                                        }
                                        checked={
                                          Boolean(
                                            asig.usar_tiempo_por_solicitud,
                                          ) &&
                                          (asig.tipos_solicitud_ids || [])
                                            .length > 0
                                        }
                                        onChange={(e) => {
                                          const activar = e.target.checked;
                                          const nuevosTiempos = {
                                            ...(asig.tiempos_por_solicitud ||
                                              {}),
                                          };
                                          if (activar) {
                                            (
                                              asig.tipos_solicitud_ids || []
                                            ).forEach((solId) => {
                                              if (!nuevosTiempos[solId]) {
                                                nuevosTiempos[solId] = {
                                                  ...asig.distribucion_atencion,
                                                  params: {
                                                    ...(asig
                                                      .distribucion_atencion
                                                      ?.params || {}),
                                                  },
                                                };
                                              }
                                            });
                                          }
                                          updateAsig({
                                            ...asig,
                                            usar_tiempo_por_solicitud: activar,
                                            tiempos_por_solicitud:
                                              nuevosTiempos,
                                          });
                                        }}
                                        className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
                                      />
                                      <span>
                                        Configurar tiempo de atención específico
                                        por tipo de solicitud
                                      </span>
                                    </label>
                                  </div>
                                )}

                              {asig.usar_tiempo_por_solicitud &&
                              srvObj.tipos_solicitud_habilitado &&
                              (asig.tipos_solicitud_ids || []).length > 0 ? (
                                <div className='flex flex-col gap-gutter-sm pl-gutter-md border-l-2 border-light-primary/30'>
                                  {srvObj.tipos_solicitud
                                    .filter((s) =>
                                      (asig.tipos_solicitud_ids || []).includes(
                                        s.id,
                                      ),
                                    )
                                    .map((sol) => (
                                      <DistributionFieldGroup
                                        key={sol.id}
                                        compact
                                        label={`Atención · ${sol.nombre}`}
                                        value={
                                          asig.tiempos_por_solicitud?.[
                                            sol.id
                                          ] || asig.distribucion_atencion
                                        }
                                        unidadTiempo={unidadTiempo}
                                        onChange={(dist) =>
                                          updateAsig({
                                            ...asig,
                                            tiempos_por_solicitud: {
                                              ...(asig.tiempos_por_solicitud ||
                                                {}),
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
                                  label='Tiempo de atención en este servicio'
                                  value={asig.distribucion_atencion}
                                  unidadTiempo={unidadTiempo}
                                  onChange={(dist) =>
                                    updateAsig({
                                      ...asig,
                                      distribucion_atencion: dist,
                                    })
                                  }
                                />
                              )}
                            </>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Interrupciones propias del polivalente */}
                <div className='border-t border-light-surface-container-high pt-gutter-md flex flex-col gap-gutter-sm'>
                  <InterruptionListEditor
                    label={
                      <>
                        <h3 className='font-label text-label-lg text-light-on-surface'>
                          Interrupciones de este servidor polivalente
                        </h3>
                      </>
                    }
                    interrupciones={pol.interrupciones || []}
                    onChange={(ints) =>
                      onActualizarPolivalente({ ...pol, interrupciones: ints })
                    }
                    modo='polivalente'
                    unidadTiempo={unidadTiempo}
                    serviciosAsignadosPolivalente={serviciosAsignados}
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
