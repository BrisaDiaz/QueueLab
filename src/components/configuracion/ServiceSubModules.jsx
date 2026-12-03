import TimeDurationInput from '../common/TimeDurationInput';

/**
 * Inspector con pestañas para los módulos opcionales de un servicio
 * (servidores periódicos, prioridad y servicios subsiguientes).
 */
export default function ServiceSubModules({
  servicio,
  serviciosDisponibles,
  tabActiva,
  onCambiarTab,
  erroresServicio = {},
  mostrarErrores = false,
  onAgregarServidorPeriodico,
  onEliminarServidorPeriodico,
  onActualizarServidorPeriodico,
  onActualizarPrioridad,
  onAgregarServicioSubsiguiente,
  onEliminarServicioSubsiguiente,
  onActualizarServicioSubsiguiente,
}) {
  const esp = servicio.configuracion_especial;
  const modulosHabilitados = [
    esp.ausencia && 'periodic',
    esp.prioridad && 'priority',
    esp.subsiguiente && 'subsequent',
  ].filter(Boolean);

  if (modulosHabilitados.length === 0) {
    return null;
  }

  const tabActual = modulosHabilitados.includes(tabActiva)
    ? tabActiva
    : modulosHabilitados[0];

  const maxServidores = Math.max(1, Number(servicio.cantidad_de_servidores) || 1);
  const periodicos = esp.servidores_periodicos || [];
  const subsiguientes = esp.servicios_subsiguientes || [];
  const erroresPeriodicos = erroresServicio.servidores_periodicos || {};
  const erroresSubs = erroresServicio.servicios_subsiguientes || {};

  const candidatosDestino = serviciosDisponibles.filter(
    (s) => s.key !== servicio.key
  );

  const getDestinosParaItem = (itemActual) => {
    const yaSeleccionados = new Set(
      subsiguientes
        .filter((s) => s.id !== itemActual.id && s.servicio)
        .map((s) => s.servicio)
    );
    return candidatosDestino.filter((s) => !yaSeleccionados.has(s.key));
  };

  return (
    <div className='flex flex-col gap-gutter-md'>
      <div
        role='tablist'
        aria-label={`Módulos avanzados de ${servicio.nombre || 'servicio'}`}
        className='grid grid-cols-1 sm:grid-cols-3 p-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant gap-gutter-xs'
      >
        {esp.ausencia && (
          <button
            role='tab'
            type='button'
            aria-selected={tabActual === 'periodic'}
            onClick={() => onCambiarTab('periodic')}
            className={`inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-sm transition-colors duration-state-change ${
              tabActual === 'periodic'
                ? 'bg-light-surface-container-lowest text-light-primary shadow-sm border border-light-outline-variant/80'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            <span
              className='material-symbols-outlined text-[16px]'
              aria-hidden='true'
            >
              event_busy
            </span>
            <span className='font-label text-label-md'>
              Servidores periódicos ({periodicos.length})
            </span>
          </button>
        )}

        {esp.prioridad && (
          <button
            role='tab'
            type='button'
            aria-selected={tabActual === 'priority'}
            onClick={() => onCambiarTab('priority')}
            className={`inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-sm transition-colors duration-state-change ${
              tabActual === 'priority'
                ? 'bg-light-surface-container-lowest text-light-primary shadow-sm border border-light-outline-variant/80'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            <span
              className='material-symbols-outlined text-[16px]'
              aria-hidden='true'
            >
              star
            </span>
            <span className='font-label text-label-md'>
              Prioridad ({esp.porcentaje_prioridad || 0}%)
            </span>
          </button>
        )}

        {esp.subsiguiente && (
          <button
            role='tab'
            type='button'
            aria-selected={tabActual === 'subsequent'}
            onClick={() => onCambiarTab('subsequent')}
            className={`inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-sm transition-colors duration-state-change ${
              tabActual === 'subsequent'
                ? 'bg-light-surface-container-lowest text-light-primary shadow-sm border border-light-outline-variant/80'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            <span
              className='material-symbols-outlined text-[16px]'
              aria-hidden='true'
            >
              alt_route
            </span>
            <span className='font-label text-label-md'>
              Subsiguientes ({subsiguientes.length})
            </span>
          </button>
        )}
      </div>

      {/* Sub-panel 1: Servidores periódicos */}
      {esp.ausencia && tabActual === 'periodic' && (
        <div
          role='tabpanel'
          className='p-gutter-lg rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-md'
        >
          <div className='flex flex-wrap items-center justify-between gap-gutter-sm'>
            <div>
              <h4 className='font-label text-label-lg text-light-on-surface'>
                Servidores periódicos
              </h4>
              <p className='font-body text-body-sm text-light-on-surface-variant'>
                Configura los tiempos de ausencia programada para cada servidor.
              </p>
            </div>
            <button
              type='button'
              disabled={periodicos.length >= maxServidores}
              onClick={onAgregarServidorPeriodico}
              className='inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest text-light-primary border-[1.5px] border-light-outline-variant hover:border-light-primary hover:bg-light-primary-tint transition-colors duration-state-change disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none'
            >
              <span
                className='material-symbols-outlined text-[16px]'
                aria-hidden='true'
              >
                add
              </span>
              <span className='font-label text-label-md'>
                Agregar Servidor Periódico
              </span>
            </button>
          </div>

          <div className='flex flex-col gap-gutter-md'>
            {periodicos.map((sp, index) => {
              const errSp = mostrarErrores ? erroresPeriodicos[sp.id] || {} : {};
              return (
                <div
                  key={sp.id}
                  className='bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md'
                >
                  <div className='flex items-center justify-between'>
                    <span className='font-label text-label-md text-light-primary'>
                      Servidor Periódico {index + 1}
                    </span>
                    {periodicos.length > 1 && (
                      <button
                        type='button'
                        aria-label={`Eliminar Servidor Periódico ${index + 1}`}
                        onClick={() => onEliminarServidorPeriodico(sp.id)}
                        className='inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:text-light-error hover:border-light-error/40 hover:bg-light-error-container transition-colors duration-state-change'
                      >
                        <span
                          className='material-symbols-outlined text-[16px]'
                          aria-hidden='true'
                        >
                          delete
                        </span>
                      </button>
                    )}
                  </div>

                  <div className='grid grid-cols-1 sm:grid-cols-2 gap-gutter-lg'>
                    <TimeDurationInput
                      label='Duración de ausencia'
                      required
                      icon='schedule'
                      value={sp.duracion_de_ausencia}
                      onChange={(val) =>
                        onActualizarServidorPeriodico(
                          sp.id,
                          'duracion_de_ausencia',
                          val
                        )
                      }
                      error={errSp.duracion_de_ausencia}
                    />
                    <TimeDurationInput
                      label='Intervalo de ausencia'
                      required
                      icon='update'
                      value={sp.intervalo_de_ausencia}
                      onChange={(val) =>
                        onActualizarServidorPeriodico(
                          sp.id,
                          'intervalo_de_ausencia',
                          val
                        )
                      }
                      error={errSp.intervalo_de_ausencia}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Sub-panel 2: Prioridad */}
      {esp.prioridad && tabActual === 'priority' && (
        <div
          role='tabpanel'
          className='p-gutter-lg rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-md'
        >
          <div>
            <h4 className='font-label text-label-lg text-light-on-surface'>
              Configuración de prioridad
            </h4>
            <p className='font-body text-body-sm text-light-on-surface-variant'>
              Asigna la regla de atención preferencial y el porcentaje de
              clientes prioritarios.
            </p>
          </div>

          <div className='bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg grid grid-cols-1 sm:grid-cols-2 gap-gutter-lg'>
            <label className='flex flex-col gap-gutter-xs'>
              <span className='font-label text-label-md text-light-on-surface-variant'>
                Tipo de prioridad
              </span>
              <select
                value={esp.tipo_prioridad}
                onChange={(e) =>
                  onActualizarPrioridad('tipo_prioridad', e.target.value)
                }
                className='w-full rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary transition-colors duration-state-change'
              >
                <option value='no_preemptiva'>
                  Sin interrupción de servicio
                </option>
                <option value='preemptiva'>
                  Con interrupción de servicio
                </option>
              </select>
            </label>

            <label className='flex flex-col gap-gutter-xs'>
              <span className='font-label text-label-md text-light-on-surface-variant'>
                Porcentaje de clientes
              </span>
              <div className='relative flex items-center'>
                <input
                  type='number'
                  min={1}
                  max={99}
                  value={esp.porcentaje_prioridad}
                  onChange={(e) =>
                    onActualizarPrioridad(
                      'porcentaje_prioridad',
                      e.target.value === '' ? '' : Number(e.target.value)
                    )
                  }
                  className={`w-full rounded border-[1.5px] bg-light-surface-container-lowest pl-gutter-md pr-10 py-gutter-sm font-mono text-mono-md tabular-nums text-light-on-surface transition-colors duration-state-change focus:ring-1 ${
                    mostrarErrores && erroresServicio.porcentaje_prioridad
                      ? 'border-light-error focus:border-light-error focus:ring-light-error'
                      : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
                  }`}
                />
                <span className='font-mono text-mono-md text-light-outline absolute right-gutter-md pointer-events-none'>
                  %
                </span>
              </div>
              {mostrarErrores && erroresServicio.porcentaje_prioridad && (
                <span className='font-body text-body-sm text-light-error'>
                  {erroresServicio.porcentaje_prioridad}
                </span>
              )}
            </label>
          </div>
        </div>
      )}

      {/* Sub-panel 3: Servicios subsiguientes */}
      {esp.subsiguiente && tabActual === 'subsequent' && (
        <div
          role='tabpanel'
          className='p-gutter-lg rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-md'
        >
          <div className='flex flex-wrap items-center justify-between gap-gutter-sm'>
            <div>
              <h4 className='font-label text-label-lg text-light-on-surface'>
                Servicios subsiguientes
              </h4>
              <p className='font-body text-body-sm text-light-on-surface-variant'>
                Configura a qué servicios derivará clientes este servicio y en
                qué porcentaje.
              </p>
            </div>
            <button
              type='button'
              disabled={subsiguientes.length >= candidatosDestino.length}
              onClick={onAgregarServicioSubsiguiente}
              className='inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest text-light-primary border-[1.5px] border-light-outline-variant hover:border-light-primary hover:bg-light-primary-tint transition-colors duration-state-change disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none'
            >
              <span
                className='material-symbols-outlined text-[16px]'
                aria-hidden='true'
              >
                add
              </span>
              <span className='font-label text-label-md'>
                Agregar Servicio Subsiguiente
              </span>
            </button>
          </div>

          {(erroresSubs.excedePorcentaje || erroresSubs.hayDuplicados) && (
            <div
              role='alert'
              className='rounded bg-light-error-container text-light-on-error-container px-gutter-md py-gutter-sm flex flex-col gap-0.5'
            >
              {erroresSubs.excedePorcentaje && (
                <span className='font-label text-label-md'>
                  {erroresSubs.excedePorcentaje}
                </span>
              )}
              {erroresSubs.hayDuplicados && (
                <span className='font-body text-body-sm'>
                  {erroresSubs.hayDuplicados}
                </span>
              )}
            </div>
          )}

          {candidatosDestino.length === 0 ? (
            <p className='font-body text-body-sm text-light-on-surface-variant'>
              No hay otros servicios disponibles para configurar como
              subsiguientes.
            </p>
          ) : (
            <div className='grid grid-cols-1 sm:grid-cols-2 gap-gutter-md'>
              {subsiguientes.map((sub, index) => {
                const errItem = mostrarErrores
                  ? erroresSubs.items?.[sub.id] || {}
                  : {};
                const opciones = getDestinosParaItem(sub);

                return (
                  <div
                    key={sub.id}
                    className='bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md'
                  >
                    <div className='flex items-center justify-between'>
                      <span className='font-label text-label-md text-light-primary'>
                        Servicio Subsiguiente {index + 1}
                      </span>
                      {subsiguientes.length > 1 && (
                        <button
                          type='button'
                          aria-label={`Eliminar Servicio Subsiguiente ${index + 1}`}
                          onClick={() => onEliminarServicioSubsiguiente(sub.id)}
                          className='inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:text-light-error hover:border-light-error/40 hover:bg-light-error-container transition-colors duration-state-change'
                        >
                          <span
                            className='material-symbols-outlined text-[16px]'
                            aria-hidden='true'
                          >
                            delete
                          </span>
                        </button>
                      )}
                    </div>

                    <label className='flex flex-col gap-gutter-xs'>
                      <span className='font-label text-label-md text-light-on-surface-variant'>
                        Servicio de destino
                      </span>
                      <select
                        value={sub.servicio}
                        onChange={(e) =>
                          onActualizarServicioSubsiguiente(
                            sub.id,
                            'servicio',
                            e.target.value
                          )
                        }
                        className={`w-full rounded border-[1.5px] bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:ring-1 ${
                          errItem.servicio
                            ? 'border-light-error focus:border-light-error focus:ring-light-error'
                            : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
                        }`}
                      >
                        <option value=''>Seleccionar servicio...</option>
                        {opciones.map((destino) => (
                          <option
                            key={destino.key}
                            value={destino.key}
                          >
                            {destino.nombre}
                          </option>
                        ))}
                      </select>
                      {errItem.servicio && (
                        <span className='font-body text-body-sm text-light-error'>
                          {errItem.servicio}
                        </span>
                      )}
                    </label>

                    <label className='flex flex-col gap-gutter-xs'>
                      <span className='font-label text-label-md text-light-on-surface-variant'>
                        Porcentaje que derivará (%)
                      </span>
                      <div className='relative flex items-center'>
                        <input
                          type='number'
                          min={0.1}
                          max={100}
                          step={0.1}
                          value={sub.porcentaje}
                          onChange={(e) =>
                            onActualizarServicioSubsiguiente(
                              sub.id,
                              'porcentaje',
                              e.target.value === ''
                                ? ''
                                : Number(e.target.value)
                            )
                          }
                          className={`w-full rounded border-[1.5px] bg-light-surface-container-lowest pl-gutter-md pr-10 py-gutter-sm font-mono text-mono-md tabular-nums text-light-on-surface focus:ring-1 ${
                            errItem.porcentaje || erroresSubs.excedePorcentaje
                              ? 'border-light-error focus:border-light-error focus:ring-light-error'
                              : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
                          }`}
                        />
                        <span className='font-mono text-mono-md text-light-outline absolute right-gutter-md pointer-events-none'>
                          %
                        </span>
                      </div>
                      {errItem.porcentaje && (
                        <span className='font-body text-body-sm text-light-error'>
                          {errItem.porcentaje}
                        </span>
                      )}
                    </label>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
