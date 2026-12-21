import ModalDialog from '../common/ModalDialog';

/**
 * Modal de bienvenida mostrado en la primera visita con el espacio de trabajo vacío,
 * permitiendo cargar los 5 servicios demo o iniciar desde cero.
 */
export default function WelcomeDemoModal({
  isOpen,
  onCargarDemo,
  onEmpezarDeCero,
}) {
  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onEmpezarDeCero}
      titleId='welcome-demo-title'
      maxWidthClass='max-w-lg'
    >
      <header className='px-gutter-xl py-gutter-lg border-b border-light-outline-variant bg-light-surface-container-low/60 flex items-center gap-gutter-md'>
        <div className='w-10 h-10 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0'>
          <span className='material-symbols-outlined text-[22px]'>
            local_post_office
          </span>
        </div>
        <div>
          <h2
            id='welcome-demo-title'
            className='font-title text-title-lg text-light-on-surface'
          >
            Bienvenido a QueueLab
          </h2>
          <p className='font-body text-body-sm text-light-on-surface-variant'>
            Laboratorio de simulación de sistemas de colas multi-servicio
          </p>
        </div>
      </header>

      <div className='p-gutter-xl flex flex-col gap-gutter-md'>
        <p className='font-body text-body-md text-light-on-surface leading-relaxed'>
          Puedes comenzar cargando un escenario de demostración con{' '}
          <strong className='font-label'>5 servicios de oficina postal</strong>{' '}
          ya configurados (incluyendo colas con prioridad), o armar tu propia
          red de servicios desde cero.
        </p>

        <div className='rounded border border-light-outline-variant/70 bg-light-surface-container-low px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface-variant'>
          Soporta múltiples colas, prioridad preemptiva, tipos de solicitud,
          servidores heterogéneos y polivalentes, interrupciones y derivaciones.
        </div>
      </div>

      <footer className='px-gutter-xl py-gutter-lg border-t border-light-outline-variant bg-light-surface-container-low/60 flex flex-wrap items-center justify-end gap-gutter-md'>
        <button
          type='button'
          onClick={onEmpezarDeCero}
          className='inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded bg-light-surface-container-lowest text-light-primary border-[1.5px] border-light-outline-variant hover:border-light-primary hover:bg-light-primary-tint transition-colors font-label text-label-lg'
        >
          Empezar desde cero
        </button>
        <button
          type='button'
          onClick={onCargarDemo}
          className='inline-flex items-center justify-center gap-gutter-xs px-gutter-xl py-gutter-sm rounded bg-light-primary text-light-on-primary border border-light-primary shadow-sm hover:bg-light-primary-container transition-colors font-label text-label-lg'
        >
          <span className='material-symbols-outlined text-[18px]'>
            auto_awesome
          </span>
          <span>Cargar servicios de demo</span>
        </button>
      </footer>
    </ModalDialog>
  );
}
