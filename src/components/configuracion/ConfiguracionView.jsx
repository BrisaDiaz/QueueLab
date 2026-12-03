import { useState } from 'react';
import GlobalParamsRail from './GlobalParamsRail';
import ServiceCard from './ServiceCard';
import NuevoServicioModal from './NuevoServicioModal';
import ConfirmDeleteModal from './ConfirmDeleteModal';

/**
 * Vista principal de configuración con barra lateral fija de parámetros globales
 * y espacio de trabajo para servicios estándar y personalizados.
 */
export default function ConfiguracionView({
  configState,
  isDisabled,
  onRunSimulation,
}) {
  const [modalNuevoAbierto, setModalNuevoAbierto] = useState(false);
  const [servicioAEliminar, setServicioAEliminar] = useState(null);

  const {
    simulacion,
    servicios,
    resumenSistema,
    validacion,
    intentoEnvio,
    actualizarSimulacion,
    actualizarCampoBaseServicio,
    toggleModuloServicio,
    agregarServidorPeriodico,
    eliminarServidorPeriodico,
    actualizarServidorPeriodico,
    actualizarPrioridad,
    agregarServicioSubsiguiente,
    eliminarServicioSubsiguiente,
    actualizarServicioSubsiguiente,
    agregarServicioPersonalizado,
    eliminarServicioPersonalizado,
    prepararEnvio,
  } = configState;

  const serviciosEstandar = servicios.filter((s) => s.es_inicial);
  const serviciosPersonalizados = servicios.filter((s) => !s.es_inicial);

  const handleEjecutar = () => {
    const configSerializada = prepararEnvio();
    if (configSerializada) {
      onRunSimulation(configSerializada);
    }
  };

  const handleConfirmarEliminar = () => {
    if (servicioAEliminar) {
      eliminarServicioPersonalizado(servicioAEliminar.key);
      setServicioAEliminar(null);
    }
  };

  return (
    <>
      <main className='flex-1 w-full max-w-[1360px] mx-auto px-page-margin py-gutter-xl grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-gutter-xl items-start'>
        <GlobalParamsRail
          simulacion={simulacion}
          resumenSistema={resumenSistema}
          erroresSimulacion={validacion.erroresSimulacion}
          mostrarErrores={intentoEnvio}
          tieneErroresGlobales={!validacion.esValido}
          isDisabled={isDisabled}
          onActualizarSimulacion={actualizarSimulacion}
          onEjecutarSimulacion={handleEjecutar}
        />

        <div className='flex flex-col gap-section'>
          {/* Sección 1: Servicios estándar */}
          <section
            aria-labelledby='services-heading'
            className='flex flex-col gap-gutter-lg'
          >
            <div className='flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-md'>
              <div>
                <h2
                  id='services-heading'
                  className='font-headline text-headline-md text-light-on-surface'
                >
                  Configuración de servicios
                </h2>
                <p className='font-body text-body-md text-light-on-surface-variant'>
                  Ajusta las tasas de atención, llegada y reglas operativas de
                  cada ventanilla.
                </p>
              </div>
              <span className='font-label text-label-md text-light-on-surface-variant shrink-0'>
                {serviciosEstandar.length} servicios estándar
              </span>
            </div>

            {serviciosEstandar.map((servicio) => (
              <ServiceCard
                key={servicio.key}
                servicio={servicio}
                serviciosDisponibles={servicios}
                erroresServicio={validacion.erroresServicios[servicio.key]}
                mostrarErrores={intentoEnvio}
                onActualizarCampo={actualizarCampoBaseServicio}
                onToggleModulo={toggleModuloServicio}
                onAgregarServidorPeriodico={agregarServidorPeriodico}
                onEliminarServidorPeriodico={eliminarServidorPeriodico}
                onActualizarServidorPeriodico={actualizarServidorPeriodico}
                onActualizarPrioridad={actualizarPrioridad}
                onAgregarServicioSubsiguiente={agregarServicioSubsiguiente}
                onEliminarServicioSubsiguiente={eliminarServicioSubsiguiente}
                onActualizarServicioSubsiguiente={
                  actualizarServicioSubsiguiente
                }
              />
            ))}
          </section>

          {/* Sección 2: Servicios personalizados */}
          <section
            aria-labelledby='custom-services-heading'
            className='flex flex-col gap-gutter-lg'
          >
            <div className='flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-md'>
              <div>
                <h2
                  id='custom-services-heading'
                  className='font-headline text-headline-md text-light-on-surface'
                >
                  Servicios personalizados
                </h2>
                <p className='font-body text-body-md text-light-on-surface-variant'>
                  Crea nuevos servicios basados en cualquier servicio de
                  referencia para hacer análisis comparativos detallados.
                </p>
              </div>
              <span className='font-label text-label-md text-light-secondary shrink-0'>
                {serviciosPersonalizados.length}{' '}
                {serviciosPersonalizados.length === 1
                  ? 'servicio creado'
                  : 'servicios creados'}
              </span>
            </div>

            {serviciosPersonalizados.map((servicio) => (
              <ServiceCard
                key={servicio.key}
                servicio={servicio}
                serviciosDisponibles={servicios}
                erroresServicio={validacion.erroresServicios[servicio.key]}
                mostrarErrores={intentoEnvio}
                onActualizarCampo={actualizarCampoBaseServicio}
                onToggleModulo={toggleModuloServicio}
                onAgregarServidorPeriodico={agregarServidorPeriodico}
                onEliminarServidorPeriodico={eliminarServidorPeriodico}
                onActualizarServidorPeriodico={actualizarServidorPeriodico}
                onActualizarPrioridad={actualizarPrioridad}
                onAgregarServicioSubsiguiente={agregarServicioSubsiguiente}
                onEliminarServicioSubsiguiente={eliminarServicioSubsiguiente}
                onActualizarServicioSubsiguiente={
                  actualizarServicioSubsiguiente
                }
                onSolicitarEliminar={setServicioAEliminar}
              />
            ))}

            <button
              type='button'
              onClick={() => setModalNuevoAbierto(true)}
              className='w-full bg-light-surface-container-low border-[1.5px] border-dashed border-light-outline-variant rounded p-gutter-xl hover:border-light-primary hover:bg-light-primary-tint/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change flex items-center justify-center gap-gutter-sm'
            >
              <span
                className='material-symbols-outlined text-[20px] text-light-primary'
                aria-hidden='true'
              >
                add_circle
              </span>
              <span className='font-label text-label-lg text-light-primary'>
                Agregar Nuevo Servicio
              </span>
            </button>
          </section>
        </div>
      </main>

      <NuevoServicioModal
        isOpen={modalNuevoAbierto}
        serviciosExistentes={servicios}
        onAgregar={agregarServicioPersonalizado}
        onCerrar={() => setModalNuevoAbierto(false)}
      />

      <ConfirmDeleteModal
        servicio={servicioAEliminar}
        onConfirmar={handleConfirmarEliminar}
        onCancelar={() => setServicioAEliminar(null)}
      />
    </>
  );
}
