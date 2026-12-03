import { useState } from 'react';
import { obtenerNombreServicio } from '../../services/config';
import {
  formatearEntero,
  obtenerIconoServicio,
} from '../../utils/serviceUiConfig';
import ServiceSubModules from './ServiceSubModules';

/**
 * Tarjeta editable de un servicio (estándar o personalizado), incluyendo tasas,
 * servidores y su inspector de módulos avanzados.
 */
export default function ServiceCard({
  servicio,
  serviciosDisponibles,
  erroresServicio = {},
  mostrarErrores = false,
  onActualizarCampo,
  onToggleModulo,
  onAgregarServidorPeriodico,
  onEliminarServidorPeriodico,
  onActualizarServidorPeriodico,
  onActualizarPrioridad,
  onAgregarServicioSubsiguiente,
  onEliminarServicioSubsiguiente,
  onActualizarServicioSubsiguiente,
  onSolicitarEliminar,
}) {
  const [tabActiva, setTabActiva] = useState('periodic');
  const esp = servicio.configuracion_especial;
  const esPersonalizado = !servicio.es_inicial;

  const capacidadTotal =
    (Number(servicio.tasa_de_atencion) || 0) *
    (Number(servicio.cantidad_de_servidores) || 0);

  const modulosActivosCount = [
    esp.ausencia,
    esp.prioridad,
    esp.subsiguiente,
  ].filter(Boolean).length;

  const nombreBase = servicio.servicio_base
    ? serviciosDisponibles.find((s) => s.key === servicio.servicio_base)
        ?.nombre || obtenerNombreServicio(servicio.servicio_base)
    : null;

  const handleToggle = (moduloKey, tabKey, checked) => {
    onToggleModulo(servicio.key, moduloKey, checked);
    if (checked) {
      setTabActiva(tabKey);
    }
  };

  const handleNumero = (campo, e) => {
    const raw = e.target.value;
    onActualizarCampo(servicio.key, campo, raw === '' ? '' : Number(raw));
  };

  return (
    <article
      className={`group bg-light-surface-container-lowest border-[1.5px] border-light-outline-variant hover:border-light-primary transition-colors duration-state-change rounded p-gutter-xl flex flex-col gap-gutter-lg ${
        modulosActivosCount > 0
          ? 'shadow-[0_4px_14px_rgba(0,67,82,0.08),inset_0_1px_0_rgba(255,255,255,0.9)]'
          : 'shadow-[0_2px_6px_rgba(0,67,82,0.05),inset_0_1px_0_rgba(255,255,255,0.9)]'
      }`}
    >
      <header className='flex flex-wrap items-center justify-between gap-gutter-md'>
        <div className='flex items-center gap-gutter-md'>
          <div
            className={`w-9 h-9 rounded transition-colors duration-state-change flex items-center justify-center shrink-0 ${
              esPersonalizado
                ? 'bg-light-secondary-container text-light-on-secondary-container group-hover:bg-light-secondary group-hover:text-light-on-secondary'
                : 'bg-light-primary-tint text-light-on-primary-tint group-hover:bg-light-primary group-hover:text-light-on-primary'
            }`}
          >
            <span
              className='material-symbols-outlined text-[20px]'
              aria-hidden='true'
            >
              {obtenerIconoServicio(servicio.key, esPersonalizado)}
            </span>
          </div>
          <div>
            <h3 className='font-title text-title-md text-light-on-surface'>
              {servicio.nombre}
            </h3>
            <p className='font-body text-body-sm text-light-on-surface-variant'>
              {nombreBase ? `Referencia: ${nombreBase} · ` : ''}
              Capacidad {nombreBase ? '' : 'total'}:{' '}
              {formatearEntero(capacidadTotal)} clientes/hora
              {modulosActivosCount > 0 &&
                ` · ${modulosActivosCount} ${
                  modulosActivosCount === 1 ? 'módulo activo' : 'módulos activos'
                }`}
            </p>
          </div>
        </div>

        {esPersonalizado && onSolicitarEliminar && (
          <button
            type='button'
            onClick={() => onSolicitarEliminar(servicio)}
            aria-label={`Eliminar ${servicio.nombre}`}
            className='inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:text-light-error hover:border-light-error/40 hover:bg-light-error-container transition-colors duration-state-change'
          >
            <span
              className='material-symbols-outlined text-[18px]'
              aria-hidden='true'
            >
              delete
            </span>
          </button>
        )}
      </header>

      <div className='grid grid-cols-1 md:grid-cols-3 gap-gutter-lg'>
        <label className='flex flex-col gap-gutter-xs'>
          <span className='font-label text-label-md text-light-on-surface-variant'>
            Tasa de atención
          </span>
          <div className='relative flex items-center'>
            <input
              type='number'
              min={0.1}
              step='any'
              value={servicio.tasa_de_atencion}
              onChange={(e) => handleNumero('tasa_de_atencion', e)}
              className={`w-full rounded border-[1.5px] bg-light-surface-container-lowest pl-gutter-md pr-12 py-gutter-sm font-mono text-mono-md tabular-nums text-light-on-surface transition-colors duration-state-change focus:ring-1 ${
                mostrarErrores && erroresServicio.tasa_de_atencion
                  ? 'border-light-error focus:border-light-error focus:ring-light-error'
                  : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
              }`}
            />
            <span className='font-body text-body-sm text-light-outline absolute right-gutter-md pointer-events-none'>
              cl/h
            </span>
          </div>
          {mostrarErrores && erroresServicio.tasa_de_atencion && (
            <span className='font-body text-body-sm text-light-error'>
              {erroresServicio.tasa_de_atencion}
            </span>
          )}
        </label>

        <label className='flex flex-col gap-gutter-xs'>
          <span className='font-label text-label-md text-light-on-surface-variant'>
            Tasa de llegada
          </span>
          <div className='relative flex items-center'>
            <input
              type='number'
              min={0}
              step='any'
              value={servicio.tasa_de_llegada}
              onChange={(e) => handleNumero('tasa_de_llegada', e)}
              className={`w-full rounded border-[1.5px] bg-light-surface-container-lowest pl-gutter-md pr-12 py-gutter-sm font-mono text-mono-md tabular-nums text-light-on-surface transition-colors duration-state-change focus:ring-1 ${
                mostrarErrores && erroresServicio.tasa_de_llegada
                  ? 'border-light-error focus:border-light-error focus:ring-light-error'
                  : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
              }`}
            />
            <span className='font-body text-body-sm text-light-outline absolute right-gutter-md pointer-events-none'>
              cl/h
            </span>
          </div>
          {mostrarErrores && erroresServicio.tasa_de_llegada && (
            <span className='font-body text-body-sm text-light-error'>
              {erroresServicio.tasa_de_llegada}
            </span>
          )}
        </label>

        <label className='flex flex-col gap-gutter-xs'>
          <span className='font-label text-label-md text-light-on-surface-variant'>
            Cantidad de servidores
          </span>
          <input
            type='number'
            min={1}
            value={servicio.cantidad_de_servidores}
            onChange={(e) => handleNumero('cantidad_de_servidores', e)}
            className={`w-full rounded border-[1.5px] bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-mono text-mono-md tabular-nums text-light-on-surface transition-colors duration-state-change focus:ring-1 ${
              mostrarErrores && erroresServicio.cantidad_de_servidores
                ? 'border-light-error focus:border-light-error focus:ring-light-error'
                : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
            }`}
          />
          {mostrarErrores && erroresServicio.cantidad_de_servidores && (
            <span className='font-body text-body-sm text-light-error'>
              {erroresServicio.cantidad_de_servidores}
            </span>
          )}
        </label>
      </div>

      <div className='pt-gutter-md border-t border-light-surface-container-high flex flex-wrap items-center gap-gutter-lg'>
        <label className='inline-flex items-center gap-gutter-sm cursor-pointer'>
          <input
            type='checkbox'
            checked={esp.ausencia}
            onChange={(e) =>
              handleToggle('ausencia', 'periodic', e.target.checked)
            }
            className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
          />
          <span
            className={`text-body-md ${
              esp.ausencia
                ? 'font-label text-light-on-surface'
                : 'font-body text-light-on-surface-variant'
            }`}
          >
            Habilitar ausencias programadas
          </span>
        </label>

        <label className='inline-flex items-center gap-gutter-sm cursor-pointer'>
          <input
            type='checkbox'
            checked={esp.prioridad}
            onChange={(e) =>
              handleToggle('prioridad', 'priority', e.target.checked)
            }
            className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
          />
          <span
            className={`text-body-md ${
              esp.prioridad
                ? 'font-label text-light-on-surface'
                : 'font-body text-light-on-surface-variant'
            }`}
          >
            Habilitar prioridad
          </span>
        </label>

        <label className='inline-flex items-center gap-gutter-sm cursor-pointer'>
          <input
            type='checkbox'
            checked={esp.subsiguiente}
            onChange={(e) =>
              handleToggle('subsiguiente', 'subsequent', e.target.checked)
            }
            className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
          />
          <span
            className={`text-body-md ${
              esp.subsiguiente
                ? 'font-label text-light-on-surface'
                : 'font-body text-light-on-surface-variant'
            }`}
          >
            Configurar servicios subsiguientes
          </span>
        </label>
      </div>

      <ServiceSubModules
        servicio={servicio}
        serviciosDisponibles={serviciosDisponibles}
        tabActiva={tabActiva}
        onCambiarTab={setTabActiva}
        erroresServicio={erroresServicio}
        mostrarErrores={mostrarErrores}
        onAgregarServidorPeriodico={() =>
          onAgregarServidorPeriodico(servicio.key)
        }
        onEliminarServidorPeriodico={(id) =>
          onEliminarServidorPeriodico(servicio.key, id)
        }
        onActualizarServidorPeriodico={(id, campo, val) =>
          onActualizarServidorPeriodico(servicio.key, id, campo, val)
        }
        onActualizarPrioridad={(campo, val) =>
          onActualizarPrioridad(servicio.key, campo, val)
        }
        onAgregarServicioSubsiguiente={() =>
          onAgregarServicioSubsiguiente(servicio.key)
        }
        onEliminarServicioSubsiguiente={(id) =>
          onEliminarServicioSubsiguiente(servicio.key, id)
        }
        onActualizarServicioSubsiguiente={(id, campo, val) =>
          onActualizarServicioSubsiguiente(servicio.key, id, campo, val)
        }
      />
    </article>
  );
}
