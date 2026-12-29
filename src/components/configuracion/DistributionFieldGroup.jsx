import {
  DISTRIBUCIONES_LLEGADA,
  DISTRIBUCIONES_TIEMPO,
  calcularTasaEquivalente,
  cambiarTipoDistribucion,
  obtenerSufijoTasa,
  obtenerSufijoTiempo,
} from '../../utils/distributions';
import { formatearDecimal } from '../../utils/serviceUiConfig';

/**
 * Selector reutilizable de distribución estadística continua para variables temporales
 * (Exponencial, Uniforme, Normal, Constante y opcionalmente 'ninguna' para llegadas).
 */
export default function DistributionFieldGroup({
  label,
  value,
  onChange,
  unidadTiempo = 'horas',
  permitirNinguna = false,
  error = null,
  mostrarTasaEquivalente = false,
  compact = false,
}) {
  const distObj = value || { distribucion: 'exponencial', params: { media: 0.1 } };
  const tipo = distObj.distribucion || 'exponencial';
  const params = distObj.params || {};
  const sufijo = obtenerSufijoTiempo(unidadTiempo);
  const sufijoTasa = obtenerSufijoTasa(unidadTiempo);
  const opciones = permitirNinguna ? DISTRIBUCIONES_LLEGADA : DISTRIBUCIONES_TIEMPO;

  const tasaEq =
    mostrarTasaEquivalente && tipo !== 'ninguna'
      ? calcularTasaEquivalente(distObj)
      : 0;

  const handleTipoChange = (nuevoTipo) => {
    onChange(cambiarTipoDistribucion(distObj, nuevoTipo));
  };

  const handleParamChange = (campo, rawValue) => {
    const val = rawValue === '' ? '' : Number(rawValue);
    onChange({
      ...distObj,
      params: {
        ...params,
        [campo]: val,
      },
    });
  };

  const inputCls = `w-full rounded border-[1.5px] bg-light-surface-container-lowest pl-gutter-sm pr-10 py-1.5 font-mono text-mono-sm tabular-nums text-light-on-surface transition-colors focus:ring-1 ${
    error
      ? 'border-light-error focus:border-light-error focus:ring-light-error'
      : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
  }`;

  return (
    <div className={`flex flex-col ${compact ? 'gap-1.5' : 'gap-gutter-sm'}`}>
      {label && (
        <div className='flex items-center justify-between gap-gutter-sm'>
          <span className='font-label text-label-md text-light-on-surface-variant'>
            {label}
          </span>
          {mostrarTasaEquivalente && tasaEq > 0 && (
            <span className='px-2 py-0.5 rounded-full bg-light-surface-container-high font-mono text-label-sm text-light-on-surface tabular-nums'>
              ~{formatearDecimal(tasaEq, 1)} {sufijoTasa}
            </span>
          )}
        </div>
      )}

      <div
        className={`grid gap-gutter-sm ${
          tipo === 'ninguna'
            ? 'grid-cols-1'
            : tipo === 'uniforme' || tipo === 'normal'
              ? 'grid-cols-1 sm:grid-cols-3'
              : 'grid-cols-1 sm:grid-cols-2'
        }`}
      >
        <select
          value={tipo}
          onChange={(e) => handleTipoChange(e.target.value)}
          className='w-full rounded border-[1.5px] border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary'
        >
          {opciones.map((op) => (
            <option
              key={op.value}
              value={op.value}
            >
              {op.label}
            </option>
          ))}
        </select>

        {tipo === 'exponencial' && (
          <div className='relative flex items-center'>
            <input
              type='number'
              step='any'
              min='0.0001'
              placeholder='Media'
              aria-label={`${label || 'Exponencial'} media`}
              value={params.media ?? ''}
              onChange={(e) => handleParamChange('media', e.target.value)}
              className={inputCls}
            />
            <span className='font-body text-body-sm text-light-outline absolute right-2.5 pointer-events-none'>
              {sufijo}
            </span>
          </div>
        )}

        {tipo === 'constante' && (
          <div className='relative flex items-center'>
            <input
              type='number'
              step='any'
              min='0.0001'
              placeholder='Valor fijo'
              aria-label={`${label || 'Constante'} valor`}
              value={params.valor ?? ''}
              onChange={(e) => handleParamChange('valor', e.target.value)}
              className={inputCls}
            />
            <span className='font-body text-body-sm text-light-outline absolute right-2.5 pointer-events-none'>
              {sufijo}
            </span>
          </div>
        )}

        {tipo === 'uniforme' && (
          <>
            <div className='relative flex items-center'>
              <input
                type='number'
                step='any'
                min='0.0001'
                placeholder='Mín.'
                aria-label={`${label || 'Uniforme'} mínimo`}
                value={params.min ?? ''}
                onChange={(e) => handleParamChange('min', e.target.value)}
                className={inputCls}
              />
              <span className='font-body text-body-sm text-light-outline absolute right-2.5 pointer-events-none'>
                {sufijo}
              </span>
            </div>
            <div className='relative flex items-center'>
              <input
                type='number'
                step='any'
                min='0.0001'
                placeholder='Máx.'
                aria-label={`${label || 'Uniforme'} máximo`}
                value={params.max ?? ''}
                onChange={(e) => handleParamChange('max', e.target.value)}
                className={inputCls}
              />
              <span className='font-body text-body-sm text-light-outline absolute right-2.5 pointer-events-none'>
                {sufijo}
              </span>
            </div>
          </>
        )}

        {tipo === 'normal' && (
          <>
            <div className='relative flex items-center'>
              <input
                type='number'
                step='any'
                min='0.0001'
                placeholder='Media μ'
                aria-label={`${label || 'Normal'} media`}
                value={params.media ?? ''}
                onChange={(e) => handleParamChange('media', e.target.value)}
                className={inputCls}
              />
              <span className='font-body text-body-sm text-light-outline absolute right-2.5 pointer-events-none'>
                μ ({sufijo})
              </span>
            </div>
            <div className='relative flex items-center'>
              <input
                type='number'
                step='any'
                min='0.0001'
                placeholder='Desv. σ'
                aria-label={`${label || 'Normal'} desviación`}
                value={params.desviacion ?? ''}
                onChange={(e) =>
                  handleParamChange('desviacion', e.target.value)
                }
                className={inputCls}
              />
              <span className='font-body text-body-sm text-light-outline absolute right-2.5 pointer-events-none'>
                σ ({sufijo})
              </span>
            </div>
          </>
        )}
      </div>

      {tipo === 'ninguna' && (
        <p className='font-body text-body-sm text-light-primary bg-light-primary-tint/50 border border-light-primary/20 rounded px-gutter-sm py-1.5'>
          Este servicio recibirá clientes únicamente mediante derivaciones desde
          otros servicios.
        </p>
      )}

      {error && (
        <span className='font-body text-body-sm text-light-error'>{error}</span>
      )}
    </div>
  );
}
