import ModalDialog from '../common/ModalDialog';

/**
 * Diálogo de confirmación para eliminar un servicio del sistema, advirtiendo
 * sobre la limpieza automática de derivaciones, polivalentes e interrupciones.
 */
export default function ConfirmDeleteModal({
  servicio,
  onConfirmar,
  onCancelar,
}) {
  return (
    <ModalDialog
      isOpen={Boolean(servicio)}
      onClose={onCancelar}
      titleId='delete-modal-title'
      maxWidthClass='max-w-md'
    >
      <header className='px-gutter-xl py-gutter-lg border-b border-light-outline-variant bg-light-surface-container-low/60 flex items-center justify-between gap-gutter-md'>
        <h2
          id='delete-modal-title'
          className='font-title text-title-md text-light-on-surface'
        >
          Eliminar servicio
        </h2>
        <button
          type='button'
          onClick={onCancelar}
          aria-label='Cerrar confirmación'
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

      <div className='p-gutter-xl flex flex-col gap-gutter-sm'>
        <p className='font-body text-body-md text-light-on-surface'>
          ¿Estás seguro de que deseas eliminar{' '}
          <strong className='font-label text-light-on-surface'>
            &ldquo;{servicio?.nombre}&rdquo;
          </strong>
          ?
        </p>
        <p className='font-body text-body-sm text-light-on-surface-variant'>
          Se eliminarán también las derivaciones subsiguientes, asignaciones de
          servidores polivalentes e interrupciones que apunten a este servicio.
        </p>
      </div>

      <footer className='px-gutter-xl py-gutter-lg border-t border-light-outline-variant bg-light-surface-container-low/60 flex items-center justify-end gap-gutter-md'>
        <button
          type='button'
          onClick={onCancelar}
          className='inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded bg-light-surface-container-lowest text-light-primary border-[1.5px] border-light-outline-variant hover:border-light-primary hover:bg-light-primary-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change'
        >
          <span className='font-label text-label-lg'>Cancelar</span>
        </button>
        <button
          type='button'
          onClick={onConfirmar}
          className='inline-flex items-center justify-center gap-gutter-xs px-gutter-xl py-gutter-sm rounded bg-light-error text-light-on-error border border-light-error shadow-sm hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-error focus-visible:ring-offset-2 active:translate-y-px transition-colors duration-state-change'
        >
          <span className='font-label text-label-lg'>Eliminar Servicio</span>
        </button>
      </footer>
    </ModalDialog>
  );
}
