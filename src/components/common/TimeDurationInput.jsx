import { useEffect, useState } from 'react';
import {
  formatDecimalToDuration,
  parseDurationToDecimal,
} from '../../utils/timeFormatter';

/**
 * Campo de entrada de duración formateado (`HH : MM` o `HH : MM : SS`)
 * que sincroniza horas decimales con el estado de configuración.
 */
export default function TimeDurationInput({
  label,
  required = false,
  value,
  onChange,
  includeSeconds = false,
  icon = 'schedule',
  error = null,
  disabled = false,
}) {
  const [texto, setTexto] = useState(() =>
    formatDecimalToDuration(Number(value), includeSeconds)
  );
  const [enfocado, setEnfocado] = useState(false);

  useEffect(() => {
    if (!enfocado) {
      setTexto(formatDecimalToDuration(Number(value), includeSeconds));
    }
  }, [value, includeSeconds, enfocado]);

  const handleChange = (e) => {
    const nuevoTexto = e.target.value;
    setTexto(nuevoTexto);

    const parsed = parseDurationToDecimal(nuevoTexto, includeSeconds);
    if (parsed.valid) {
      onChange(parsed.value);
    } else if (nuevoTexto.trim() === '') {
      onChange(0);
    }
  };

  const handleBlur = () => {
    setEnfocado(false);
    const parsed = parseDurationToDecimal(texto, includeSeconds);
    if (parsed.valid) {
      onChange(parsed.value);
      setTexto(formatDecimalToDuration(parsed.value, includeSeconds));
    } else {
      setTexto(formatDecimalToDuration(Number(value), includeSeconds));
    }
  };

  const placeholder = includeSeconds ? 'hh : mm : ss' : 'hh : mm';

  return (
    <label className='flex flex-col gap-gutter-xs'>
      <span className='font-label text-label-md text-light-on-surface-variant'>
        {label} {required && <span className='text-light-error'>*</span>}
      </span>
      <div className='relative flex items-center'>
        <span
          aria-hidden='true'
          className='material-symbols-outlined text-[18px] text-light-outline absolute left-gutter-md pointer-events-none'
        >
          {icon}
        </span>
        <input
          type='text'
          value={texto}
          placeholder={placeholder}
          disabled={disabled}
          onFocus={() => setEnfocado(true)}
          onChange={handleChange}
          onBlur={handleBlur}
          className={`w-full rounded border-[1.5px] bg-light-surface-container-lowest pl-9 pr-gutter-md py-gutter-sm font-mono text-mono-md tabular-nums text-light-on-surface transition-colors duration-state-change focus:outline-none focus:ring-1 ${
            error
              ? 'border-light-error focus:border-light-error focus:ring-light-error'
              : 'border-light-outline-variant focus:border-light-primary focus:ring-light-primary'
          }`}
        />
      </div>
      {error && (
        <span className='font-body text-body-sm text-light-error'>{error}</span>
      )}
    </label>
  );
}
