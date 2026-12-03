import { useEffect } from 'react';

/**
 * Contenedor modal accesible con cierre por tecla Escape y clic en el fondo.
 */
export default function ModalDialog({
  isOpen,
  onClose,
  titleId,
  maxWidthClass = 'max-w-3xl',
  children,
}) {
  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.body.classList.add('overflow-hidden');

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.classList.remove('overflow-hidden');
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className='fixed inset-0 z-50 bg-light-on-surface/45 px-page-margin py-gutter-xl overflow-y-auto flex items-center justify-center'
    >
      <div
        role='dialog'
        aria-modal='true'
        aria-labelledby={titleId}
        className={`w-full ${maxWidthClass} my-auto bg-light-surface-container-lowest border-[1.5px] border-light-outline-variant rounded shadow-[0_16px_40px_rgba(0,31,39,0.22),inset_0_1px_0_rgba(255,255,255,0.9)] flex flex-col overflow-hidden`}
      >
        {children}
      </div>
    </div>
  );
}
