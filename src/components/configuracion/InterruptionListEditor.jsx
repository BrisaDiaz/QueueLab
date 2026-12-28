import {
  crearInterrupcionPorDefecto,
  crearTramoProbabilisticoPorDefecto,
  evaluarCompatibilidadSuplencia,
  obtenerServidoresDelServicio,
  obtenerTodosLosServidoresSistema,
} from '../../utils/simulationConfigSchema';
import DistributionFieldGroup from './DistributionFieldGroup';

/**
 * Editor reutilizable de interrupciones (modo 'local', 'polivalente' o 'global').
 * Garantiza listas mutuamente excluyentes entre Afectados, Contingencia y Suplencia,
 * mostrando advertencias no bloqueantes cuando un suplente no atiende habitualmente
 * el servicio afectado.
 */
export default function InterruptionListEditor({
  interrupciones = [],
  onChange,
  modo = 'local',
  label = null,
  unidadTiempo = 'horas',
  servicioActual = null,
  todosLosServicios = [],
  servidoresPolivalentes = [],
  serviciosAsignadosPolivalente = [],
}) {
  const servidoresDelServicio =
    modo === 'local' && servicioActual
      ? obtenerServidoresDelServicio(servicioActual)
      : [];

  const todosLosServidores =
    modo === 'local'
      ? obtenerTodosLosServidoresSistema(
          todosLosServicios,
          servidoresPolivalentes,
        )
      : [];

  const handleAgregar = () => {
    const nueva = crearInterrupcionPorDefecto(unidadTiempo, {
      nombre: `Interrupción ${interrupciones.length + 1}`,
      alcance: modo === 'global' ? 'todos' : undefined,
      servicios_ids: modo === 'global' ? [] : undefined,
      afecta_polivalentes: modo === 'global' ? true : undefined,
      servidores_afectados_ids:
        modo === 'local' && servidoresDelServicio.length > 0
          ? [servidoresDelServicio[0].id]
          : [],
    });
    onChange([...interrupciones, nueva]);
  };

  const handleActualizar = (id, patch) => {
    onChange(
      interrupciones.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    );
  };

  const handleEliminar = (id) => {
    onChange(interrupciones.filter((item) => item.id !== id));
  };

  const toggleItemEnLista = (item, campo, valId) => {
    const actual = item[campo] || [];
    const existe = actual.includes(valId);
    const nuevaLista = existe
      ? actual.filter((x) => x !== valId)
      : [...actual, valId];

    const patch = { [campo]: nuevaLista };
    // Exclusión mutua en interrupciones locales (regla §4)
    if (modo === 'local' && !existe) {
      if (campo === 'servidores_afectados_ids') {
        patch.servidores_contingencia_ids = (
          item.servidores_contingencia_ids || []
        ).filter((x) => x !== valId);
        patch.servidores_suplencia_ids = (
          item.servidores_suplencia_ids || []
        ).filter((x) => x !== valId);
      } else if (campo === 'servidores_contingencia_ids') {
        patch.servidores_suplencia_ids = (
          item.servidores_suplencia_ids || []
        ).filter((x) => x !== valId);
      }
    }
    handleActualizar(item.id, patch);
  };

  return (
    <div className='flex flex-col gap-gutter-md'>
      <div className='flex items-center justify-between flex-wrap gap-gutter-sm'>
        {label && label}
        <button
          type='button'
          onClick={handleAgregar}
          className='inline-flex items-center gap-1 font-label text-label-md text-light-primary hover:underline'
        >
          <span className='material-symbols-outlined text-[18px]'>add</span>
          <span>Agregar Interrupción</span>
        </button>
      </div>
      {interrupciones.length === 0 ? (
        modo === 'global' ? (
          <div className='bg-white rounded border border-dashed border-light-outline-variant bg-light-surface-container-low/60 px-gutter-xl py-gutter-lg text-center'>
            <p className='font-body text-body-md text-light-on-surface-variant'>
              No hay interrupciones configuradas. Agrega una si deseas modelar
              detenciones que afecten a varios servicios al mismo tiempo.
            </p>
          </div>
        ) : (
          <p className='font-body text-body-sm text-light-on-surface-variant italic'>
            No hay interrupciones configuradas.
          </p>
        )
      ) : (
        interrupciones.map((item) => {
          const afectadosSet = new Set(item.servidores_afectados_ids || []);
          const contingenciaSet = new Set(
            item.servidores_contingencia_ids || [],
          );
          const suplentesIncompatibles =
            modo === 'local' && servicioActual
              ? (item.servidores_suplencia_ids || [])
                  .map((supId) =>
                    evaluarCompatibilidadSuplencia(
                      supId,
                      servicioActual,
                      item.servidores_afectados_ids || [],
                      todosLosServicios,
                      servidoresPolivalentes,
                    ),
                  )
                  .filter((r) => !r.compatible && r.motivo)
              : [];

          return (
            <div
              key={item.id}
              className={`rounded border border-light-outline-variant ${modo === 'global' ? 'bg-white p-gutter-xl' : 'bg-light-surface-container-low p-gutter-md'} flex flex-col gap-gutter-md`}
            >
              <div
                className={`flex items-center justify-between gap-gutter-md ${modo === 'global' ? 'border-b border-light-surface-container-high pb-gutter-md' : ''}`}
              >
                <div className='flex items-center gap-gutter-sm flex-1 min-w-0'>
                  <span className='material-symbols-outlined text-[20px] text-on-warning-container'>
                    electric_bolt
                  </span>
                  <input
                    type='text'
                    value={item.nombre || ''}
                    placeholder='Nombre de la interrupción'
                    onChange={(e) =>
                      handleActualizar(item.id, { nombre: e.target.value })
                    }
                    className='w-full rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary'
                  />
                </div>
                <button
                  type='button'
                  onClick={() => handleEliminar(item.id)}
                  aria-label={`Eliminar ${item.nombre || 'interrupción'}`}
                  className='inline-flex items-center justify-center w-8 h-8 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-error hover:border-light-error/40 hover:bg-light-error-container transition-colors'
                >
                  <span className='material-symbols-outlined text-[18px]'>
                    delete
                  </span>
                </button>
              </div>
              <div
                className={`flex flex-col gap-gutter-md ${modo === 'global' ? 'rounded border border-light-outline-variant bg-light-surface-container-low p-gutter-md' : ''}`}
              >
                <div className='grid grid-cols-1 md:grid-cols-3 gap-gutter-sm'>
                  <label className='flex flex-col gap-1'>
                    <span className='font-label text-label-md text-light-on-surface-variant'>
                      Programación
                    </span>
                    <select
                      value={item.modo_programacion || 'periodica'}
                      onChange={(e) =>
                        handleActualizar(item.id, {
                          modo_programacion: e.target.value,
                        })
                      }
                      className='rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary'
                    >
                      <option value='periodica'>Periódica recurrente</option>
                      <option value='unica'>Única (programada)</option>
                    </select>
                  </label>

                  <label className='flex flex-col gap-1'>
                    <span className='font-label text-label-md text-light-on-surface-variant'>
                      Tipo de duración
                    </span>
                    <select
                      value={item.duracion_tipo || 'constante'}
                      onChange={(e) =>
                        handleActualizar(item.id, {
                          duracion_tipo: e.target.value,
                        })
                      }
                      className='rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary'
                    >
                      <option value='constante'>Duración fija</option>
                      <option value='aleatoria'>Distribución continua</option>
                      <option value='probabilistica'>
                        Tramos probabilísticos
                      </option>
                      <option value='permanente'>Permanente (fin turno)</option>
                    </select>
                  </label>

                  <label className='flex flex-col gap-1'>
                    <span className='font-label text-label-md text-light-on-surface-variant'>
                      Si el servidor está ocupado
                    </span>
                    <select
                      value={item.prioridad_interrupcion || 'no_preemptiva'}
                      onChange={(e) =>
                        handleActualizar(item.id, {
                          prioridad_interrupcion: e.target.value,
                        })
                      }
                      className='rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary'
                    >
                      <option value='no_preemptiva'>
                        No preemptiva (termina cliente actual)
                      </option>
                      <option value='preemptiva'>
                        Preemptiva (pausa cliente en On-hold)
                      </option>
                    </select>
                  </label>
                </div>

                <div className='grid grid-cols-1 md:grid-cols-2 gap-gutter-md'>
                  <DistributionFieldGroup
                    compact
                    label='Primera ocurrencia'
                    value={item.primera_ocurrencia_dist}
                    unidadTiempo={unidadTiempo}
                    onChange={(dist) =>
                      handleActualizar(item.id, {
                        primera_ocurrencia_dist: dist,
                      })
                    }
                  />
                  {item.modo_programacion === 'periodica' && (
                    <DistributionFieldGroup
                      compact
                      label='Intervalo entre interrupciones'
                      value={item.intervalo_dist}
                      unidadTiempo={unidadTiempo}
                      onChange={(dist) =>
                        handleActualizar(item.id, { intervalo_dist: dist })
                      }
                    />
                  )}
                </div>

                {(item.duracion_tipo === 'constante' ||
                  item.duracion_tipo === 'aleatoria') && (
                  <DistributionFieldGroup
                    compact
                    label='Duración de la interrupción'
                    value={item.duracion_dist}
                    unidadTiempo={unidadTiempo}
                    onChange={(dist) =>
                      handleActualizar(item.id, { duracion_dist: dist })
                    }
                  />
                )}

                {item.duracion_tipo === 'probabilistica' && (
                  <div className='flex flex-col gap-gutter-xs'>
                    <div className='flex items-center justify-between mb-1'>
                      <span className='font-label text-label-md text-light-on-surface-variant'>
                        Tramos de duración probabilística
                      </span>
                      <button
                        type='button'
                        onClick={() =>
                          handleActualizar(item.id, {
                            duracion_probabilidades: [
                              ...(item.duracion_probabilidades || []),
                              crearTramoProbabilisticoPorDefecto(
                                unidadTiempo,
                                0,
                                0.25,
                              ),
                            ],
                          })
                        }
                        className='font-label text-label-md text-light-primary hover:underline'
                      >
                        + Agregar tramo
                      </button>
                    </div>
                    {(item.duracion_probabilidades || []).map((tramo) => (
                      <div
                        key={tramo.id}
                        className='grid grid-cols-[90px_1fr_auto] gap-gutter-sm items-start'
                      >
                        <div className='relative flex items-center'>
                          <input
                            type='number'
                            min='0'
                            max='100'
                            value={tramo.probabilidad}
                            onChange={(e) => {
                              const val =
                                e.target.value === ''
                                  ? ''
                                  : Number(e.target.value);
                              handleActualizar(item.id, {
                                duracion_probabilidades:
                                  item.duracion_probabilidades.map((t) =>
                                    t.id === tramo.id
                                      ? { ...t, probabilidad: val }
                                      : t,
                                  ),
                              });
                            }}
                            className='w-full rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-2 py-1.5 pr-6 font-mono text-mono-sm text-light-on-surface'
                          />
                          <span className='font-body text-body-sm text-light-outline absolute right-2'>
                            %
                          </span>
                        </div>
                        <DistributionFieldGroup
                          compact
                          value={tramo.dist}
                          unidadTiempo={unidadTiempo}
                          onChange={(dist) =>
                            handleActualizar(item.id, {
                              duracion_probabilidades:
                                item.duracion_probabilidades.map((t) =>
                                  t.id === tramo.id ? { ...t, dist } : t,
                                ),
                            })
                          }
                        />
                        <button
                          type='button'
                          disabled={item.duracion_probabilidades.length <= 1}
                          onClick={() =>
                            handleActualizar(item.id, {
                              duracion_probabilidades:
                                item.duracion_probabilidades.filter(
                                  (t) => t.id !== tramo.id,
                                ),
                            })
                          }
                          className='p-1 text-light-on-surface-variant hover:text-light-error disabled:opacity-40'
                        >
                          <span className='material-symbols-outlined text-[18px]'>
                            close
                          </span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {item.duracion_tipo === 'permanente' &&
                  (modo === 'global' ? (
                    <p className='font-body text-body-sm text-on-warning-container bg-warning-container rounded px-gutter-sm py-1.5'>
                      Interrupción permanente: al dispararse, el o los servicios
                      seleccionados quedan fuera de servicio hasta finalizar la
                      corrida.
                    </p>
                  ) : (
                    <p className='font-body text-body-sm text-on-warning-container bg-warning-container rounded px-gutter-sm py-1.5'>
                      Interrupción permanente: al dispararse, el o los
                      servidores seleccionados quedan fuera de servicio hasta
                      finalizar la corrida.
                    </p>
                  ))}

                {/* Segmentación de servidores en modo LOCAL */}
                {modo === 'local' && (
                  <div className='flex flex-col gap-gutter-md border-t border-light-outline-variant/60 pt-gutter-sm'>
                    <div>
                      <span className='font-label text-label-md text-light-on-surface-variant block mb-1'>
                        1. Servidores afectados (se pausan durante la
                        interrupción)
                      </span>
                      <div className='flex flex-wrap gap-x-gutter-lg gap-y-1.5'>
                        {servidoresDelServicio.map((srv) => (
                          <label
                            key={srv.id}
                            className='inline-flex items-center gap-1.5 cursor-pointer font-body text-body-sm text-light-on-surface'
                          >
                            <input
                              type='checkbox'
                              checked={afectadosSet.has(srv.id)}
                              onChange={() =>
                                toggleItemEnLista(
                                  item,
                                  'servidores_afectados_ids',
                                  srv.id,
                                )
                              }
                              className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
                            />
                            <span>{srv.nombre}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className='font-label text-label-md text-light-on-surface-variant block mb-1'>
                        2. Servidores de contingencia (ejecutan la tarea si los
                        afectados están ocupados)
                      </span>
                      <div className='flex flex-wrap gap-x-gutter-lg gap-y-1.5'>
                        {servidoresDelServicio.filter(
                          (srv) => !afectadosSet.has(srv.id),
                        ).length === 0 ? (
                          <span className='font-body text-body-sm text-light-on-surface-variant italic'>
                            No hay otros servidores en el servicio disponibles
                            para contingencia.
                          </span>
                        ) : (
                          servidoresDelServicio
                            .filter((srv) => !afectadosSet.has(srv.id))
                            .map((srv) => (
                              <label
                                key={srv.id}
                                className='inline-flex items-center gap-1.5 cursor-pointer font-body text-body-sm text-light-on-surface'
                              >
                                <input
                                  type='checkbox'
                                  checked={contingenciaSet.has(srv.id)}
                                  onChange={() =>
                                    toggleItemEnLista(
                                      item,
                                      'servidores_contingencia_ids',
                                      srv.id,
                                    )
                                  }
                                  className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
                                />
                                <span>{srv.nombre}</span>
                              </label>
                            ))
                        )}
                      </div>
                    </div>

                    <div>
                      <span className='font-label text-label-md text-light-on-surface-variant block mb-1'>
                        3. Servidores de suplencia (cubren temporalmente la cola
                        del afectado)
                      </span>
                      <div className='flex flex-wrap gap-x-gutter-lg gap-y-1.5 w-full'>
                        {todosLosServidores.filter(
                          (srv) =>
                            !afectadosSet.has(srv.id) &&
                            !contingenciaSet.has(srv.id),
                        ).length === 0 ? (
                          <span className='font-body text-body-sm text-light-on-surface-variant italic'>
                            No hay otros servidores en el servicio disponibles
                            para suplencia.
                          </span>
                        ) : (
                          <div className='w-full mt-1 flex flex-wrap gap-x-gutter-lg gap-y-1.5'>
                            {todosLosServidores
                              .filter(
                                (srv) =>
                                  !afectadosSet.has(srv.id) &&
                                  !contingenciaSet.has(srv.id),
                              )
                              .map((srv) => (
                                <label
                                  key={srv.id}
                                  className='inline-flex items-center gap-1.5 cursor-pointer font-body text-body-sm text-light-on-surface'
                                >
                                  <input
                                    type='checkbox'
                                    checked={(
                                      item.servidores_suplencia_ids || []
                                    ).includes(srv.id)}
                                    onChange={() =>
                                      toggleItemEnLista(
                                        item,
                                        'servidores_suplencia_ids',
                                        srv.id,
                                      )
                                    }
                                    className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
                                  />
                                  <span>{srv.etiquetaCompleta}</span>
                                </label>
                              ))}
                          </div>
                        )}

                        {suplentesIncompatibles.length > 0 && (
                          <div className='mt-2 rounded bg-warning-container text-on-warning-container px-gutter-sm py-1.5 flex items-start gap-2 font-body text-body-sm'>
                            <span className='material-symbols-outlined text-[18px] shrink-0'>
                              warning
                            </span>
                            <div className='flex flex-col gap-0.5'>
                              {suplentesIncompatibles.map((adv, aIdx) => (
                                <span key={aIdx}>{adv.motivo}</span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Segmentación parcial en modo POLIVALENTE */}
                {modo === 'polivalente' && (
                  <div className='border-t border-light-outline-variant/60 pt-gutter-sm'>
                    <span className='font-label text-label-md text-light-on-surface-variant block mb-1'>
                      Servicios afectados por esta interrupción (vacío = todos)
                    </span>
                    {serviciosAsignadosPolivalente.length === 0 ? (
                      <span className='font-body text-body-sm text-light-on-surface-variant italic'>
                        Asigna al menos un servicio al polivalente para
                        seleccionarlo aquí.
                      </span>
                    ) : (
                      <div className='flex flex-wrap gap-x-gutter-lg gap-y-1.5'>
                        {serviciosAsignadosPolivalente.map((srv) => (
                          <label
                            key={srv.id}
                            className='inline-flex items-center gap-1.5 cursor-pointer font-body text-body-sm text-light-on-surface'
                          >
                            <input
                              type='checkbox'
                              checked={(
                                item.servicios_afectados_ids || []
                              ).includes(srv.id)}
                              onChange={() =>
                                toggleItemEnLista(
                                  item,
                                  'servicios_afectados_ids',
                                  srv.id,
                                )
                              }
                              className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
                            />
                            <span>{srv.nombre}</span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Alcance en modo GLOBAL */}
                {modo === 'global' && (
                  <div className='flex flex-col gap-gutter-sm border-t border-light-outline-variant/60 pt-gutter-sm'>
                    <div className='flex flex-wrap items-center gap-gutter-lg'>
                      <label className='inline-flex items-center gap-2 font-body text-body-sm text-light-on-surface cursor-pointer'>
                        <input
                          type='radio'
                          name={`alcance-${item.id}`}
                          checked={item.alcance !== 'seleccion'}
                          onChange={() =>
                            handleActualizar(item.id, { alcance: 'todos' })
                          }
                          className='text-light-primary focus:ring-light-primary'
                        />
                        <span>Todos los servicios</span>
                      </label>
                      <label className='inline-flex items-center gap-2 font-body text-body-sm text-light-on-surface cursor-pointer'>
                        <input
                          type='radio'
                          name={`alcance-${item.id}`}
                          checked={item.alcance === 'seleccion'}
                          onChange={() =>
                            handleActualizar(item.id, { alcance: 'seleccion' })
                          }
                          className='text-light-primary focus:ring-light-primary'
                        />
                        <span>Seleccionar servicios específicos</span>
                      </label>

                      <label className='inline-flex items-center gap-2 font-body text-body-sm text-light-on-surface cursor-pointer'>
                        <input
                          type='checkbox'
                          checked={item.afecta_polivalentes !== false}
                          onChange={(e) =>
                            handleActualizar(item.id, {
                              afecta_polivalentes: e.target.checked,
                            })
                          }
                          className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
                        />
                        <span>Afectar servidores polivalentes</span>
                      </label>
                    </div>

                    {item.alcance === 'seleccion' && (
                      <div className='flex flex-wrap gap-x-gutter-lg gap-y-1.5'>
                        {todosLosServicios.map((srv) => (
                          <label
                            key={srv.id}
                            className='inline-flex items-center gap-1.5 cursor-pointer font-body text-body-sm text-light-on-surface'
                          >
                            <input
                              type='checkbox'
                              checked={(item.servicios_ids || []).includes(
                                srv.id,
                              )}
                              onChange={() =>
                                toggleItemEnLista(item, 'servicios_ids', srv.id)
                              }
                              className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
                            />
                            <span>{srv.nombre}</span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
