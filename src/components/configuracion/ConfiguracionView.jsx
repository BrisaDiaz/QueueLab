import { useState } from 'react';
import ConfirmDeleteModal from './ConfirmDeleteModal';
import GlobalInterruptionsSection from './GlobalInterruptionsSection';
import GlobalParamsRail from './GlobalParamsRail';
import MultitaskServersSection from './MultitaskServersSection';
import NuevoServicioModal from './NuevoServicioModal';
import ServiceCard from './ServiceCard';
import WelcomeDemoModal from './WelcomeDemoModal';

/**
 * Vista principal de configuración unificada con barra lateral fija de
 * parámetros globales, catálogo plano de tarjetas de servicio,
 * servidores polivalentes e interrupciones globales.
 */
export default function ConfiguracionView({
  configState,
  isDisabled,
  onRunSimulation,
}) {
  const [modalAbierto, setModalAbierto] = useState(false);
  const [servicioEditando, setServicioEditando] = useState(null);
  const [servicioAEliminar, setServicioAEliminar] = useState(null);

  const {
    simulacion,
    servicios,
    servidoresPolivalentes,
    interrupcionesGlobales,
    resumenSistema,
    validacion,
    intentoEnvio,
    modalBienvenidaAbierto,
    actualizarSimulacion,
    actualizarCapacidadGlobal,
    cerrarBienvenida,
    cargarDemo,
    agregarServicio,
    actualizarServicio,
    eliminarServicio,
    agregarPolivalente,
    actualizarPolivalente,
    eliminarPolivalente,
    reemplazarInterrupcionesGlobales,
    prepararEnvio,
  } = configState;

  const handleAbrirNuevo = () => {
    setServicioEditando(null);
    setModalAbierto(true);
  };

  const handleAbrirEditar = (servicio) => {
    setServicioEditando(servicio);
    setModalAbierto(true);
  };

  const handleGuardarServicio = (servicioGuardado) => {
    if (servicioEditando) {
      actualizarServicio(servicioGuardado);
    } else {
      agregarServicio(servicioGuardado);
    }
    setModalAbierto(false);
    setServicioEditando(null);
  };

  const handleConfirmarEliminar = () => {
    if (servicioAEliminar) {
      eliminarServicio(servicioAEliminar.id);
      setServicioAEliminar(null);
    }
  };

  const handleEjecutar = () => {
    const configSerializada = prepararEnvio();
    if (configSerializada) {
      onRunSimulation(configSerializada);
    }
  };

  return (
    <>
      <main className='flex-1 w-full max-w-[1360px] mx-auto px-page-margin py-gutter-xl grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-gutter-xl items-start'>
        <GlobalParamsRail
          simulacion={simulacion}
          resumenSistema={resumenSistema}
          erroresGlobales={validacion.erroresGlobales}
          advertencias={validacion.advertencias}
          mostrarErrores={intentoEnvio}
          tieneErrores={!validacion.valido}
          isDisabled={isDisabled}
          onActualizarSimulacion={actualizarSimulacion}
          onActualizarCapacidadGlobal={actualizarCapacidadGlobal}
          onEjecutarSimulacion={handleEjecutar}
        />

        <div className='flex flex-col gap-gutter-2xl min-w-0'>
          {/* Sección unificada de servicios */}
          <section
            aria-labelledby='services-heading'
            className='flex flex-col gap-gutter-lg'
          >
            <header className='flex flex-wrap items-center justify-between gap-gutter-md'>
              <div>
                <div className='flex items-center gap-gutter-sm'>
                  <h1
                    id='services-heading'
                    className='font-headline text-headline-sm text-light-on-surface'
                  >
                    Servicios del Sistema
                  </h1>
                  <span className='px-2.5 py-0.5 rounded-full bg-light-primary-tint text-light-on-primary-tint font-mono text-label-md'>
                    {servicios.length}
                  </span>
                </div>
                <p className='font-body text-body-md text-light-on-surface-variant'>
                  Configura los servicios, sus colas, servidores dedicados e
                  interrupciones locales
                </p>
              </div>

              <div className='flex items-center gap-gutter-sm'>
                {servicios.length === 0 && (
                  <button
                    type='button'
                    onClick={cargarDemo}
                    className='inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded bg-light-surface-container-lowest text-light-primary border-[1.5px] border-light-primary hover:bg-light-primary-tint transition-colors font-label text-label-lg'
                  >
                    <span className='material-symbols-outlined text-[18px]'>
                      auto_awesome
                    </span>
                    <span>Cargar servicios de demo</span>
                  </button>
                )}

                <button
                  type='button'
                  onClick={handleAbrirNuevo}
                  className='inline-flex items-center gap-gutter-xs px-gutter-xl py-gutter-sm rounded bg-light-primary text-light-on-primary border border-light-primary shadow-sm hover:bg-light-primary-container transition-colors font-label text-label-lg'
                >
                  <span className='material-symbols-outlined text-[18px]'>
                    add
                  </span>
                  <span>Agregar Servicio</span>
                </button>
              </div>
            </header>

            {servicios.length === 0 ? (
              <div className='rounded border-[1.5px] border-dashed border-light-outline-variant bg-light-surface-container-lowest p-gutter-2xl text-center flex flex-col items-center gap-gutter-md'>
                <div className='w-12 h-12 rounded-full bg-light-primary-tint text-light-primary flex items-center justify-center'>
                  <span className='material-symbols-outlined text-[26px]'>
                    add_business
                  </span>
                </div>
                <div className='max-w-md'>
                  <h2 className='font-title text-title-md text-light-on-surface'>
                    Todavía no hay servicios configurados
                  </h2>
                  <p className='font-body text-body-md text-light-on-surface-variant mt-1'>
                    Crea un servicio personalizado desde cero o carga el conjunto
                    de demostración para explorar el simulador al instante.
                  </p>
                </div>
                <div className='flex flex-wrap gap-gutter-md justify-center'>
                  <button
                    type='button'
                    onClick={cargarDemo}
                    className='inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded bg-light-surface-container-lowest text-light-primary border-[1.5px] border-light-primary hover:bg-light-primary-tint font-label text-label-lg'
                  >
                    <span className='material-symbols-outlined text-[18px]'>
                      auto_awesome
                    </span>
                    <span>Cargar servicios de demo</span>
                  </button>
                  <button
                    type='button'
                    onClick={handleAbrirNuevo}
                    className='inline-flex items-center gap-gutter-xs px-gutter-xl py-gutter-sm rounded bg-light-primary text-light-on-primary border border-light-primary shadow-sm hover:bg-light-primary-container font-label text-label-lg'
                  >
                    <span className='material-symbols-outlined text-[18px]'>
                      add
                    </span>
                    <span>Crear primer servicio</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className='grid grid-cols-1 md:grid-cols-2 gap-gutter-lg'>
                {servicios.map((servicio) => (
                  <ServiceCard
                    key={servicio.id}
                    servicio={servicio}
                    todosLosServicios={servicios}
                    servidoresPolivalentes={servidoresPolivalentes}
                    unidadTiempo={simulacion.unidad_tiempo}
                    errores={validacion.erroresPorServicio?.[servicio.id] || []}
                    advertencias={
                      validacion.advertenciasPorServicio?.[servicio.id] || []
                    }
                    mostrarErrores={intentoEnvio}
                    onEditar={handleAbrirEditar}
                    onEliminar={setServicioAEliminar}
                  />
                ))}
              </div>
            )}
          </section>

          <MultitaskServersSection
            servidoresPolivalentes={servidoresPolivalentes}
            servicios={servicios}
            unidadTiempo={simulacion.unidad_tiempo}
            onAgregarPolivalente={agregarPolivalente}
            onActualizarPolivalente={actualizarPolivalente}
            onEliminarPolivalente={eliminarPolivalente}
          />

          <GlobalInterruptionsSection
            interrupcionesGlobales={interrupcionesGlobales}
            servicios={servicios}
            unidadTiempo={simulacion.unidad_tiempo}
            onActualizarLista={reemplazarInterrupcionesGlobales}
          />
        </div>
      </main>

      <NuevoServicioModal
        isOpen={modalAbierto}
        servicioEditando={servicioEditando}
        todosLosServicios={servicios}
        servidoresPolivalentes={servidoresPolivalentes}
        unidadTiempo={simulacion.unidad_tiempo}
        onGuardar={handleGuardarServicio}
        onCerrar={() => {
          setModalAbierto(false);
          setServicioEditando(null);
        }}
      />

      <ConfirmDeleteModal
        servicio={servicioAEliminar}
        onConfirmar={handleConfirmarEliminar}
        onCancelar={() => setServicioAEliminar(null)}
      />

      <WelcomeDemoModal
        isOpen={modalBienvenidaAbierto && servicios.length === 0}
        onCargarDemo={cargarDemo}
        onEmpezarDeCero={() => {
          cerrarBienvenida();
        }}
      />
    </>
  );
}
