import { useEffect, useState } from 'react';
import { obtenerClaveServicio } from '../../services/config';
import {
  normalizarServicioEstado,
  validarServicio,
} from '../../utils/simulationConfigSchema';
import ModalDialog from '../common/ModalDialog';
import ServiceSubModules from './ServiceSubModules';

const crearBorradorVacio = () =>
  normalizarServicioEstado({
    key: 'nuevo_servicio',
    nombre: '',
    es_inicial: false,
    servicio_base: null,
    tasa_de_atencion: '',
    tasa_de_llegada: '',
    cantidad_de_servidores: '',
  });

/**
 * Modal para crear un nuevo servicio personalizado, opcionalmente a partir
 * de un servicio de referencia existente.
 */
export default function NuevoServicioModal({
  isOpen,
  serviciosExistentes,
  onAgregar,
  onCerrar,
}) {
  const [borrador, setBorrador] = useState(crearBorradorVacio);
  const [tabActiva, setTabActiva] = useState('periodic');
  const [intentoEnvio, setIntentoEnvio] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setBorrador(crearBorradorVacio());
      setTabActiva('periodic');
      setIntentoEnvio(false);
    }
  }, [isOpen]);

  const serviciosBase = serviciosExistentes.filter((s) => s.es_inicial);
  const serviciosPersonalizados = serviciosExistentes.filter(
    (s) => !s.es_inicial
  );

  const errores = validarServicio(borrador, serviciosExistentes, {
    validarNombreUnico: true,
  });

  const handleSeleccionarBase = (baseKey) => {
    if (!baseKey) {
      setBorrador((prev) => ({
        ...crearBorradorVacio(),
        nombre: prev.nombre,
      }));
      return;
    }

    const ref = serviciosExistentes.find((s) => s.key === baseKey);
    if (!ref) return;

    const clonado = normalizarServicioEstado({
      ...ref,
      key: 'nuevo_servicio',
      nombre: borrador.nombre,
      es_inicial: false,
      servicio_base: baseKey,
    });
    setBorrador(clonado);

    const esp = clonado.configuracion_especial;
    if (esp.ausencia) setTabActiva('periodic');
    else if (esp.prioridad) setTabActiva('priority');
    else if (esp.subsiguiente) setTabActiva('subsequent');
  };

  const handleNumero = (campo, raw) => {
    const val = raw === '' ? '' : Number(raw);
    setBorrador((prev) => {
      const actualizado = { ...prev, [campo]: val };
      if (campo === 'cantidad_de_servidores') {
        const maxServ = Math.max(1, Number(val) || 1);
        const periodicos =
          actualizado.configuracion_especial.servidores_periodicos;
        if (periodicos.length > maxServ) {
          actualizado.configuracion_especial = {
            ...actualizado.configuracion_especial,
            servidores_periodicos: periodicos.slice(0, maxServ),
          };
        }
      }
      return actualizado;
    });
  };

  const actualizarEspecial = (updater) => {
    setBorrador((prev) => ({
      ...prev,
      configuracion_especial: updater(prev.configuracion_especial),
    }));
  };

  const handleToggleModulo = (modulo, tabKey, habilitado) => {
    actualizarEspecial((esp) => ({ ...esp, [modulo]: habilitado }));
    if (habilitado) {
      setTabActiva(tabKey);
    }
  };

  const handleAgregarPeriodico = () => {
    const maxServ = Math.max(1, Number(borrador.cantidad_de_servidores) || 1);
    actualizarEspecial((esp) => {
      if (esp.servidores_periodicos.length >= maxServ) return esp;
      const nextId =
        esp.servidores_periodicos.reduce((m, s) => Math.max(m, s.id), 0) + 1;
      return {
        ...esp,
        servidores_periodicos: [
          ...esp.servidores_periodicos,
          { id: nextId, duracion_de_ausencia: 12 / 60, intervalo_de_ausencia: 1 },
        ],
      };
    });
  };

  const handleEliminarPeriodico = (id) => {
    actualizarEspecial((esp) => {
      if (esp.servidores_periodicos.length <= 1) return esp;
      return {
        ...esp,
        servidores_periodicos: esp.servidores_periodicos.filter(
          (sp) => sp.id !== id
        ),
      };
    });
  };

  const handleActualizarPeriodico = (id, campo, valor) => {
    actualizarEspecial((esp) => ({
      ...esp,
      servidores_periodicos: esp.servidores_periodicos.map((sp) =>
        sp.id === id ? { ...sp, [campo]: valor } : sp
      ),
    }));
  };

  const handleAgregarSubsiguiente = () => {
    actualizarEspecial((esp) => {
      const nextId =
        esp.servicios_subsiguientes.reduce((m, s) => Math.max(m, s.id), 0) + 1;
      return {
        ...esp,
        servicios_subsiguientes: [
          ...esp.servicios_subsiguientes,
          { id: nextId, servicio: '', porcentaje: 20 },
        ],
      };
    });
  };

  const handleEliminarSubsiguiente = (id) => {
    actualizarEspecial((esp) => {
      if (esp.servicios_subsiguientes.length <= 1) return esp;
      return {
        ...esp,
        servicios_subsiguientes: esp.servicios_subsiguientes.filter(
          (item) => item.id !== id
        ),
      };
    });
  };

  const handleActualizarSubsiguiente = (id, campo, valor) => {
    actualizarEspecial((esp) => ({
      ...esp,
      servicios_subsiguientes: esp.servicios_subsiguientes.map((item) =>
        item.id === id ? { ...item, [campo]: valor } : item
      ),
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setIntentoEnvio(true);
    if (Object.keys(errores).length > 0) return;

    const nombreTrim = borrador.nombre.trim();
    const nombreFormateado =
      nombreTrim.charAt(0).toUpperCase() + nombreTrim.slice(1);
    const key = obtenerClaveServicio(nombreTrim);

    onAgregar({
      ...borrador,
      key,
      nombre: nombreFormateado,
      es_inicial: false,
      tasa_de_atencion: Number(borrador.tasa_de_atencion),
      tasa_de_llegada: Number(borrador.tasa_de_llegada),
      cantidad_de_servidores: Number(borrador.cantidad_de_servidores),
    });
    onCerrar();
  };

  const esp = borrador.configuracion_especial;

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onCerrar}
      titleId='modal-new-service-title'
      maxWidthClass='max-w-3xl'
    >
      <header className='px-gutter-xl py-gutter-lg border-b border-light-outline-variant bg-light-surface-container-low/60 flex items-center justify-between gap-gutter-md'>
        <div className='flex items-center gap-gutter-md'>
          <div className='w-9 h-9 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0 shadow-sm'>
            <span
              className='material-symbols-outlined text-[20px]'
              aria-hidden='true'
            >
              add_business
            </span>
          </div>
          <div>
            <h2
              id='modal-new-service-title'
              className='font-headline text-headline-md text-light-on-surface'
            >
              Nuevo Servicio
            </h2>
            <p className='font-body text-body-sm text-light-on-surface-variant'>
              Configura un servicio personalizado para análisis comparativo.
            </p>
          </div>
        </div>

        <button
          type='button'
          onClick={onCerrar}
          aria-label='Cerrar diálogo'
          className='inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:text-light-on-surface hover:border-light-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change'
        >
          <span
            className='material-symbols-outlined text-[18px]'
            aria-hidden='true'
          >
            close
          </span>
        </button>
      </header>

      <form
        id='nuevo-servicio-form'
        onSubmit={handleSubmit}
        className='p-gutter-xl flex flex-col gap-gutter-xl'
      >
        <div className='grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-start'>
          <label className='flex flex-col gap-gutter-xs'>
            <span className='font-label text-label-md text-light-on-surface'>
              Nombre del servicio <span className='text-light-error'>*</span>
            </span>
            <input
              type='text'
              value={borrador.nombre}
              onChange={(e) =>
                setBorrador((prev) => ({ ...prev, nombre: e.target.value }))
              }
              placeholder='Ej: Envío Express, Atención VIP, etc.'
              className={`w-full rounded border-[1.5px] bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/60 transition-colors duration-state-change focus:ring-1 ${
                intentoEnvio && errores.nombre
                  ? 'border-light-error focus:border-light-error focus:ring-light-error'
                  : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
              }`}
            />
            {intentoEnvio && errores.nombre && (
              <span className='font-body text-body-sm text-light-error'>
                {errores.nombre}
              </span>
            )}
          </label>

          <label className='flex flex-col gap-gutter-xs'>
            <span className='font-label text-label-md text-light-on-surface'>
              Servicio de referencia{' '}
              <span className='font-body font-normal text-light-on-surface-variant'>
                (opcional)
              </span>
            </span>
            <select
              value={borrador.servicio_base || ''}
              onChange={(e) => handleSeleccionarBase(e.target.value)}
              className='w-full rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary transition-colors duration-state-change'
            >
              <option value=''>Crear desde cero</option>
              <optgroup label='Servicios de referencia iniciales'>
                {serviciosBase.map((s) => (
                  <option
                    key={s.key}
                    value={s.key}
                  >
                    {s.nombre}
                  </option>
                ))}
              </optgroup>
              {serviciosPersonalizados.length > 0 && (
                <optgroup label='Servicios personalizados creados'>
                  {serviciosPersonalizados.map((s) => (
                    <option
                      key={s.key}
                      value={s.key}
                    >
                      {s.nombre}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>
        </div>

        <div className='bg-light-surface-container-low border border-light-outline-variant rounded p-gutter-lg grid grid-cols-1 sm:grid-cols-3 gap-gutter-lg'>
          <label className='flex flex-col gap-gutter-xs'>
            <span className='font-label text-label-md text-light-on-surface'>
              Tasa de atención <span className='text-light-error'>*</span>
            </span>
            <div className='relative flex items-center'>
              <input
                type='number'
                min={0.1}
                step='any'
                placeholder='10'
                value={borrador.tasa_de_atencion}
                onChange={(e) =>
                  handleNumero('tasa_de_atencion', e.target.value)
                }
                className={`w-full rounded border-[1.5px] bg-light-surface-container-lowest pl-gutter-md pr-12 py-gutter-sm font-mono text-mono-md tabular-nums text-light-on-surface placeholder:text-light-on-surface-variant/60 transition-colors duration-state-change focus:ring-1 ${
                  intentoEnvio && errores.tasa_de_atencion
                    ? 'border-light-error focus:border-light-error focus:ring-light-error'
                    : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
                }`}
              />
              <span className='font-body text-body-sm text-light-on-surface-variant absolute right-gutter-md pointer-events-none'>
                cl/h
              </span>
            </div>
            {intentoEnvio && errores.tasa_de_atencion && (
              <span className='font-body text-body-sm text-light-error'>
                {errores.tasa_de_atencion}
              </span>
            )}
          </label>

          <label className='flex flex-col gap-gutter-xs'>
            <span className='font-label text-label-md text-light-on-surface'>
              Tasa de llegada <span className='text-light-error'>*</span>
            </span>
            <div className='relative flex items-center'>
              <input
                type='number'
                min={0}
                step='any'
                placeholder='25'
                value={borrador.tasa_de_llegada}
                onChange={(e) =>
                  handleNumero('tasa_de_llegada', e.target.value)
                }
                className={`w-full rounded border-[1.5px] bg-light-surface-container-lowest pl-gutter-md pr-12 py-gutter-sm font-mono text-mono-md tabular-nums text-light-on-surface placeholder:text-light-on-surface-variant/60 transition-colors duration-state-change focus:ring-1 ${
                  intentoEnvio && errores.tasa_de_llegada
                    ? 'border-light-error focus:border-light-error focus:ring-light-error'
                    : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
                }`}
              />
              <span className='font-body text-body-sm text-light-on-surface-variant absolute right-gutter-md pointer-events-none'>
                cl/h
              </span>
            </div>
            {intentoEnvio && errores.tasa_de_llegada && (
              <span className='font-body text-body-sm text-light-error'>
                {errores.tasa_de_llegada}
              </span>
            )}
          </label>

          <label className='flex flex-col gap-gutter-xs'>
            <span className='font-label text-label-md text-light-on-surface'>
              Cantidad de servidores <span className='text-light-error'>*</span>
            </span>
            <input
              type='number'
              min={1}
              placeholder='2'
              value={borrador.cantidad_de_servidores}
              onChange={(e) =>
                handleNumero('cantidad_de_servidores', e.target.value)
              }
              className={`w-full rounded border-[1.5px] bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-mono text-mono-md tabular-nums text-light-on-surface placeholder:text-light-on-surface-variant/60 transition-colors duration-state-change focus:ring-1 ${
                intentoEnvio && errores.cantidad_de_servidores
                  ? 'border-light-error focus:border-light-error focus:ring-light-error'
                  : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
              }`}
            />
            {intentoEnvio && errores.cantidad_de_servidores && (
              <span className='font-body text-body-sm text-light-error'>
                {errores.cantidad_de_servidores}
              </span>
            )}
          </label>
        </div>

        <div className='flex flex-col gap-gutter-md'>
          <div className='flex flex-wrap items-center gap-gutter-lg border-t border-light-surface-container-high pt-gutter-lg'>
            <label className='inline-flex items-center gap-gutter-sm cursor-pointer'>
              <input
                type='checkbox'
                checked={esp.ausencia}
                onChange={(e) =>
                  handleToggleModulo('ausencia', 'periodic', e.target.checked)
                }
                className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
              />
              <span className='font-label text-label-md text-light-on-surface'>
                Habilitar ausencias programadas
              </span>
            </label>

            <label className='inline-flex items-center gap-gutter-sm cursor-pointer'>
              <input
                type='checkbox'
                checked={esp.prioridad}
                onChange={(e) =>
                  handleToggleModulo('prioridad', 'priority', e.target.checked)
                }
                className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
              />
              <span className='font-label text-label-md text-light-on-surface'>
                Habilitar prioridad
              </span>
            </label>

            <label className='inline-flex items-center gap-gutter-sm cursor-pointer'>
              <input
                type='checkbox'
                checked={esp.subsiguiente}
                onChange={(e) =>
                  handleToggleModulo(
                    'subsiguiente',
                    'subsequent',
                    e.target.checked
                  )
                }
                className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
              />
              <span className='font-label text-label-md text-light-on-surface'>
                Configurar servicios subsiguientes
              </span>
            </label>
          </div>

          <ServiceSubModules
            servicio={borrador}
            serviciosDisponibles={serviciosExistentes}
            tabActiva={tabActiva}
            onCambiarTab={setTabActiva}
            erroresServicio={errores}
            mostrarErrores={intentoEnvio}
            onAgregarServidorPeriodico={handleAgregarPeriodico}
            onEliminarServidorPeriodico={handleEliminarPeriodico}
            onActualizarServidorPeriodico={handleActualizarPeriodico}
            onActualizarPrioridad={(campo, val) =>
              actualizarEspecial((prevEsp) => ({ ...prevEsp, [campo]: val }))
            }
            onAgregarServicioSubsiguiente={handleAgregarSubsiguiente}
            onEliminarServicioSubsiguiente={handleEliminarSubsiguiente}
            onActualizarServicioSubsiguiente={handleActualizarSubsiguiente}
          />
        </div>
      </form>

      <footer className='px-gutter-xl py-gutter-lg border-t border-light-outline-variant bg-light-surface-container-low/60 flex items-center justify-end gap-gutter-md'>
        <button
          type='button'
          onClick={onCerrar}
          className='inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded bg-light-surface-container-lowest text-light-primary border-[1.5px] border-light-outline-variant hover:border-light-primary hover:bg-light-primary-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change'
        >
          <span className='font-label text-label-lg'>Cancelar</span>
        </button>

        <button
          type='submit'
          form='nuevo-servicio-form'
          className='inline-flex items-center justify-center gap-gutter-xs px-gutter-xl py-gutter-sm rounded bg-light-primary text-light-on-primary border border-light-primary shadow-sm hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 active:translate-y-px transition-colors duration-state-change'
        >
          <span
            className='material-symbols-outlined text-[18px]'
            aria-hidden='true'
          >
            add
          </span>
          <span className='font-label text-label-lg'>Agregar Servicio</span>
        </button>
      </footer>
    </ModalDialog>
  );
}
