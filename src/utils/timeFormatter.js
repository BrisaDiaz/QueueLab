/**
 * Utilidades de formateo y parseo de duraciones en horas decimales.
 */

const pad2 = (num) => String(Math.max(0, Math.floor(num))).padStart(2, '0');

/**
 * Convierte horas decimales al formato legible `HH:MM:SS`.
 * @param {number} hours - Cantidad de horas en formato decimal.
 * @returns {string} Cadena `HH:MM:SS` o `'-'` si el valor no es válido.
 */
export const formatHoursToHHMMSS = (hours) => {
  if (typeof hours !== 'number' || Number.isNaN(hours) || hours < 0) {
    return '-';
  }

  const totalSeconds = Math.round(hours * 3600);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;

  return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
};

/**
 * Convierte horas decimales a formato de entrada espaciado `HH : MM` o `HH : MM : SS`.
 * @param {number} decimalHours - Valor numérico en horas.
 * @param {boolean} [includeSeconds=false] - Si incluye componente de segundos.
 * @returns {string} Duración formateada.
 */
export const formatDecimalToDuration = (
  decimalHours,
  includeSeconds = false
) => {
  if (
    typeof decimalHours !== 'number' ||
    Number.isNaN(decimalHours) ||
    decimalHours < 0
  ) {
    return includeSeconds ? '00 : 00 : 00' : '00 : 00';
  }

  if (includeSeconds) {
    const totalSeconds = Math.round(decimalHours * 3600);
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    return `${pad2(h)} : ${pad2(m)} : ${pad2(s)}`;
  }

  const totalMinutes = Math.round(decimalHours * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${pad2(h)} : ${pad2(m)}`;
};

/**
 * Parsea una cadena `HH : MM` o `HH : MM : SS` a horas decimales.
 * @param {string} rawText - Texto ingresado por el usuario.
 * @param {boolean} [includeSeconds=false] - Si espera formato con segundos.
 * @returns {{ valid: boolean, value: number }} Resultado del parseo.
 */
export const parseDurationToDecimal = (rawText, includeSeconds = false) => {
  const cleaned = String(rawText || '').replace(/\s+/g, '');
  if (!cleaned) {
    return { valid: false, value: NaN };
  }

  const parts = cleaned.split(':');
  const maxParts = includeSeconds ? 3 : 2;
  if (parts.length < 2 || parts.length > maxParts) {
    return { valid: false, value: NaN };
  }

  const numbers = parts.map((p) => Number(p));
  if (numbers.some((n) => !Number.isInteger(n) || n < 0)) {
    return { valid: false, value: NaN };
  }

  const [hours, minutes, seconds = 0] = numbers;
  if (minutes >= 60 || seconds >= 60) {
    return { valid: false, value: NaN };
  }

  return {
    valid: true,
    value: hours + minutes / 60 + seconds / 3600,
  };
};
