import { Logo} from '../svg/Logo'
const VISTAS = [
  { key: 'configuracion', label: 'Configuración', icon: 'tune', siempreVisible: true },
  {
    key: 'diagrama',
    label: 'Diagrama',
    icon: 'account_tree',
    siempreVisible: true,
  },
  {
    key: 'resultados',
    label: 'Resultados de simulación',
    icon: 'analytics',
    siempreVisible: false,
  },
  {
    key: 'vector',
    label: 'Vector de estados',
    icon: 'table_chart',
    siempreVisible: false,
  },
];

/**
 * Cabecera superior de la aplicación con identidad institucional y navegación entre vistas.
 */
export default function AppHeader({
  vistaActiva,
  onCambiarVista,
  hayResultados,
}) {
  return (
    <header className='bg-light-surface-container-lowest border-b border-light-outline-variant'>
      <div className='max-w-[1360px] mx-auto px-page-margin py-gutter-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-lg'>
        <div className='flex items-center gap-gutter-md'>
          <div className='w-10 h-10 rounded bg-light-primary text-light-on-primary flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] shrink-0'>
            <span
              className='p-2'
              aria-hidden='true'
            >
              <Logo style={{width: '100%'}} />
            </span>
          </div>
          <div className='flex flex-col'>
            <div className='flex items-center gap-gutter-sm'>
              <span className='font-label text-label-sm uppercase tracking-wider text-light-primary'>
                Sistema de simulación
              </span>
            </div>
            <h1 className='font-headline text-headline-lg text-light-on-surface'>
              QueueLab
            </h1>
          </div>
        </div>

        <nav
          aria-label='Vistas de simulación'
          className='inline-flex flex-wrap p-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant gap-gutter-xs self-start sm:self-auto'
        >
          {VISTAS.filter((v) => v.siempreVisible || hayResultados).map(
            (vista) => {
              const activa = vistaActiva === vista.key;
              return (
                <button
                  key={vista.key}
                  type='button'
                  onClick={() => onCambiarVista(vista.key)}
                  aria-current={activa ? 'page' : undefined}
                  className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-sm transition-colors duration-state-change ${
                    activa
                      ? 'bg-light-surface-container-lowest text-light-primary border border-light-outline-variant/80 shadow-sm'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  <span
                    className='material-symbols-outlined text-[16px]'
                    aria-hidden='true'
                  >
                    {vista.icon}
                  </span>
                  <span className='font-label text-label-md'>
                    {vista.label}
                  </span>
                </button>
              );
            },
          )}
        </nav>
      </div>
    </header>
  );
}
