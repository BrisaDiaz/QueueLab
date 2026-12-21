import { useEffect, useState } from 'react';
import { crearServiciosDemo, generarServicioKey } from '../../services/config';
import { ICONOS_SERVICIOS_DISPONIBLES } from '../../utils/serviceUiConfig';
import {
  crearServicioPorDefecto,
  generarId,
  normalizarServicioEstado,
  validarServicio,
} from '../../utils/simulationConfigSchema';
import ModalDialog from '../common/ModalDialog';
import DistributionFieldGroup from './DistributionFieldGroup';
import InterruptionListEditor from './InterruptionListEditor';
import {
  ColasSubModule,
  DerivacionesSubModule,
  ServidoresSubModule,
  SolicitudesSubModule,
} from './ServiceSubModules';

const TABS = [
  { id: 'general', label: 'General y Llegadas', icon: 'tune' },
  { id: 'colas', label: 'Colas', icon: 'queue' },
  { id: 'solicitudes', label: 'Solicitudes', icon: 'category' },
  { id: 'servidores', label: 'Servidores', icon: 'support_agent' },
  { id: 'interrupciones', label: 'Interrupciones', icon: 'bolt' },
  { id: 'derivaciones', label: 'Derivaciones', icon: 'alt_route' },
];

/**
 * Modal unificado de creación y edición completa de un servicio.
 * Mantiene borrador temporal hasta confirmar, valida reglas completas e
 * implementa confirmación al guardar al cambiar a 'Sin llegadas directas'.
 */
export default function NuevoServicioModal({
  isOpen,
  servicioEditando = null,
  todosLosServicios = [],
  servidoresPolivalentes = [],
  unidadTiempo = 'horas',
  onGuardar,
  onCerrar,
}) {
  const esEdicion = Boolean(servicioEditando);
  const [tabActiva, setTabActiva] = useState('general');
  const [draft, setDraft] = useState(() => crearServicioPorDefecto(unidadTiempo));
  const [erroresGuardado, setErroresGuardado] = useState([]);
  const [confirmandoSinLlegadas, setConfirmandoSinLlegadas] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setTabActiva('general');
    setErroresGuardado([]);
    setConfirmandoSinLlegadas(false);

    if (servicioEditando) {
      setDraft(structuredClone(servicioEditando));
    } else {
      setDraft(crearServicioPorDefecto(unidadTiempo));
    }
  }, [isOpen, servicioEditando, unidadTiempo]);

  const plantillasDemo = crearServiciosDemo(unidadTiempo);

  const aplicarPlantilla = (demoId) => {
    const plantilla = plantillasDemo.find((d) => d.id === demoId);
    if (!plantilla) return;
    setDraft(
      normalizarServicioEstado(
        {
          ...structuredClone(plantilla),
          id: generarId('srv'),
          nombre: `${plantilla.nombre} (Copia)`,
          key: generarServicioKey(`${plantilla.nombre}_copia`),
        },
        unidadTiempo
      )
    );
  };

  const finalizarGuardado = (servicioFinal) => {
    onGuardar({
      ...servicioFinal,
      key: generarServicioKey(servicioFinal.nombre) || servicioFinal.id,
    });
  };

  const handleIntentarGuardar = () => {
    const resultadoVal = validarServicio(
      draft,
      todosLosServicios,
      servidoresPolivalentes
    );
    if (resultadoVal.errores.length > 0) {
      setErroresGuardado(resultadoVal.errores);
      return;
    }
    setErroresGuardado([]);

    // Regla §8 (Resolución final): confirmar limpieza de porcentajes previos de cola AL GUARDAR
    const teniaLlegadasAntes =
      servicioEditando &&
      servicioEditando.llegadas?.distribucion !== 'ninguna';
    const ahoraSinLlegadas = draft.llegadas?.distribucion === 'ninguna';
    const tienePorcentajesPrevios = (draft.colas || []).some(
      (c) => Number(c.porcentaje_clientes) > 0
    );

    if (teniaLlegadasAntes && ahoraSinLlegadas && tienePorcentajesPrevios) {
      setConfirmandoSinLlegadas(true);
      return;
    }

    finalizarGuardado(draft);
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onCerrar}
      titleId='service-modal-title'
      maxWidthClass='max-w-4xl'
    >
      <header className='px-gutter-xl py-gutter-lg border-b border-light-outline-variant bg-light-surface-container-low/60 flex items-center justify-between gap-gutter-md'>
        <div>
          <h2
            id='service-modal-title'
            className='font-title text-title-lg text-light-on-surface'
          >
            {esEdicion ? `Editar · ${servicioEditando.nombre}` : 'Agregar Servicio'}
          </h2>
          <p className='font-body text-body-sm text-light-on-surface-variant'>
            Configura llegadas, colas, tipos de solicitud, servidores,
            interrupciones y derivaciones
          </p>
        </div>

        <button
          type='button'
          onClick={onCerrar}
          aria-label='Cerrar modal'
          className='inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:text-light-on-surface hover:border-light-primary transition-colors'
        >
          <span className='material-symbols-outlined text-[18px]'>close</span>
        </button>
      </header>

      {/* Navegación por pestañas del modal */}
      <nav
        aria-label='Secciones del servicio'
        className='px-gutter-xl pt-gutter-md border-b border-light-outline-variant bg-light-surface-container-lowest flex overflow-x-auto gap-1'
      >
        {TABS.map((tab) => {
          const activa = tabActiva === tab.id;
          return (
            <button
              key={tab.id}
              type='button'
              onClick={() => setTabActiva(tab.id)}
              className={`inline-flex items-center gap-1.5 px-gutter-md py-gutter-sm border-b-2 whitespace-nowrap font-label text-label-md transition-colors ${
                activa
                  ? 'border-light-primary text-light-primary'
                  : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              <span className='material-symbols-outlined text-[17px]'>
                {tab.icon}
              </span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Contenido de la pestaña activa */}
      <div className='p-gutter-xl max-h-[65vh] overflow-y-auto flex flex-col gap-gutter-lg'>
        {tabActiva === 'general' && (
          <div className='flex flex-col gap-gutter-lg'>
            {!esEdicion && (
              <label className='flex flex-col gap-1'>
                <span className='font-label text-label-sm text-light-on-surface-variant'>
                  Opcional: cargar parámetros desde plantilla demo
                </span>
                <select
                  defaultValue=''
                  onChange={(e) => {
                    if (e.target.value) aplicarPlantilla(e.target.value);
                  }}
                  className='max-w-md rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1.5 font-body text-body-sm text-light-on-surface'
                >
                  <option value=''>-- En blanco (servicio nuevo) --</option>
                  {plantillasDemo.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nombre}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className='grid grid-cols-1 md:grid-cols-[1fr_200px] gap-gutter-md'>
              <label className='flex flex-col gap-1'>
                <span className='font-label text-label-md text-light-on-surface-variant'>
                  Nombre del servicio
                </span>
                <input
                  type='text'
                  value={draft.nombre}
                  placeholder='Ej. Envíos Internacionales'
                  onChange={(e) =>
                    setDraft({ ...draft, nombre: e.target.value })
                  }
                  className='rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary'
                />
              </label>

              <label className='flex flex-col gap-1'>
                <span className='font-label text-label-md text-light-on-surface-variant'>
                  Icono representativo
                </span>
                <select
                  value={draft.icon || 'local_post_office'}
                  onChange={(e) => setDraft({ ...draft, icon: e.target.value })}
                  className='rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface'
                >
                  {ICONOS_SERVICIOS_DISPONIBLES.map((ic) => (
                    <option key={ic.id} value={ic.id}>
                      {ic.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className='rounded border border-light-outline-variant bg-light-surface-container-low p-gutter-md'>
              <DistributionFieldGroup
                permitirNinguna
                mostrarTasaEquivalente
                label='Distribución de tiempo entre llegadas de clientes'
                value={draft.llegadas}
                unidadTiempo={unidadTiempo}
                onChange={(dist) => setDraft({ ...draft, llegadas: dist })}
              />
            </div>
          </div>
        )}

        {tabActiva === 'colas' && (
          <ColasSubModule
            draft={draft}
            unidadTiempo={unidadTiempo}
            onChangeDraft={setDraft}
          />
        )}

        {tabActiva === 'solicitudes' && (
          <SolicitudesSubModule draft={draft} onChangeDraft={setDraft} />
        )}

        {tabActiva === 'servidores' && (
          <ServidoresSubModule
            draft={draft}
            servidoresPolivalentes={servidoresPolivalentes}
            unidadTiempo={unidadTiempo}
            onChangeDraft={setDraft}
          />
        )}

        {tabActiva === 'interrupciones' && (
          <InterruptionListEditor
            interrupciones={draft.interrupciones || []}
            onChange={(ints) => setDraft({ ...draft, interrupciones: ints })}
            modo='local'
            unidadTiempo={unidadTiempo}
            servicioActual={draft}
            todosLosServicios={todosLosServicios.map((s) =>
              s.id === draft.id ? draft : s
            )}
            servidoresPolivalentes={servidoresPolivalentes}
          />
        )}

        {tabActiva === 'derivaciones' && (
          <DerivacionesSubModule
            draft={draft}
            todosLosServicios={todosLosServicios}
            onChangeDraft={setDraft}
          />
        )}

        {erroresGuardado.length > 0 && (
          <div
            role='alert'
            className='rounded bg-light-error-container text-light-on-error-container px-gutter-md py-gutter-sm flex flex-col gap-1'
          >
            <span className='font-label text-label-md'>
              Revisa los siguientes puntos antes de guardar:
            </span>
            {erroresGuardado.map((err, i) => (
              <span key={i} className='font-body text-body-sm'>
                • {err}
              </span>
            ))}
          </div>
        )}

        {confirmandoSinLlegadas && (
          <div className='rounded border border-warning-container bg-warning-container text-on-warning-container p-gutter-md flex flex-col gap-gutter-sm'>
            <p className='font-body text-body-md'>
              Has cambiado este servicio a <strong>Sin llegadas directas</strong>.
              ¿Deseas limpiar a 0% los porcentajes previos configurados en sus
              colas?
            </p>
            <div className='flex flex-wrap gap-gutter-sm justify-end'>
              <button
                type='button'
                onClick={() =>
                  finalizarGuardado({
                    ...draft,
                    colas: draft.colas.map((c) => ({
                      ...c,
                      porcentaje_clientes: 0,
                    })),
                  })
                }
                className='px-gutter-md py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-md'
              >
                Limpiar porcentajes a 0% y guardar
              </button>
              <button
                type='button'
                onClick={() => finalizarGuardado(draft)}
                className='px-gutter-md py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md'
              >
                Conservar porcentajes y guardar
              </button>
            </div>
          </div>
        )}
      </div>

      <footer className='px-gutter-xl py-gutter-lg border-t border-light-outline-variant bg-light-surface-container-low/60 flex items-center justify-end gap-gutter-md'>
        <button
          type='button'
          onClick={onCerrar}
          className='px-gutter-lg py-gutter-sm rounded bg-light-surface-container-lowest text-light-primary border-[1.5px] border-light-outline-variant hover:border-light-primary font-label text-label-lg'
        >
          Cancelar
        </button>
        <button
          type='button'
          onClick={handleIntentarGuardar}
          className='inline-flex items-center gap-gutter-xs px-gutter-xl py-gutter-sm rounded bg-light-primary text-light-on-primary border border-light-primary shadow-sm hover:bg-light-primary-container font-label text-label-lg'
        >
          <span className='material-symbols-outlined text-[18px]'>check</span>
          <span>{esEdicion ? 'Guardar cambios' : 'Crear servicio'}</span>
        </button>
      </footer>
    </ModalDialog>
  );
}
