/**
 * Catálogo de distribuciones continuas para variables temporales,
 * utilidades de conversión entre unidades (horas/minutos) y cálculo de tasas.
 */

export const MIN_TIEMPO_POSITIVO = 0.001;
export const FACTOR_MINUTOS_POR_HORA = 60;

export const DISTRIBUCIONES_TIEMPO = [
  { value: 'exponencial', label: 'Exponencial' },
  { value: 'uniforme', label: 'Uniforme' },
  { value: 'normal', label: 'Normal' },
  { value: 'constante', label: 'Constante' },
];

export const DISTRIBUCIONES_LLEGADA = [
  ...DISTRIBUCIONES_TIEMPO,
  { value: 'ninguna', label: 'Sin llegadas directas (solo derivados)' },
];

export const LABELS_DISTRIBUCION = {
  exponencial: 'Exponencial',
  uniforme: 'Uniforme',
  normal: 'Normal',
  constante: 'Constante',
  ninguna: 'Sin llegadas directas',
};

/**
 * Redondea un número de forma limpia para evitar ruido de punto flotante tras conversiones.
 */
export const redondearLimpio = (valor, decimales = 6) => {
  if (!Number.isFinite(valor)) return valor;
  const factor = 10 ** decimales;
  return Math.round(valor * factor) / factor;
};

/**
 * Convierte un valor numérico de tiempo entre 'horas' y 'minutos'.
 * Mantiene vacío/null sin modificar.
 */
export const convertirValorTiempo = (valor, desdeUnidad, haciaUnidad) => {
  if (
    valor === null ||
    valor === undefined ||
    valor === '' ||
    desdeUnidad === haciaUnidad
  ) {
    return valor;
  }

  const num = Number(valor);
  if (!Number.isFinite(num)) return valor;

  if (desdeUnidad === 'horas' && haciaUnidad === 'minutos') {
    return redondearLimpio(num * FACTOR_MINUTOS_POR_HORA);
  }
  if (desdeUnidad === 'minutos' && haciaUnidad === 'horas') {
    return redondearLimpio(num / FACTOR_MINUTOS_POR_HORA);
  }
  return valor;
};

/**
 * Crea una configuración por defecto para una distribución dada en la unidad indicada.
 */
export const crearDistribucionPorDefecto = (
  distribucion = 'exponencial',
  mediaBaseHoras = 0.1,
  unidadTiempo = 'horas'
) => {
  const factor = unidadTiempo === 'minutos' ? FACTOR_MINUTOS_POR_HORA : 1;
  const media = redondearLimpio(mediaBaseHoras * factor);

  switch (distribucion) {
    case 'ninguna':
      return { distribucion: 'ninguna', params: {} };
    case 'uniforme':
      return {
        distribucion: 'uniforme',
        params: {
          min: redondearLimpio(Math.max(MIN_TIEMPO_POSITIVO, media * 0.7)),
          max: redondearLimpio(Math.max(MIN_TIEMPO_POSITIVO * 2, media * 1.3)),
        },
      };
    case 'normal':
      return {
        distribucion: 'normal',
        params: {
          media,
          desviacion: redondearLimpio(Math.max(MIN_TIEMPO_POSITIVO, media * 0.2)),
        },
      };
    case 'constante':
      return {
        distribucion: 'constante',
        params: { valor: media },
      };
    case 'exponencial':
    default:
      return {
        distribucion: 'exponencial',
        params: { media },
      };
  }
};

/**
 * Normaliza un objeto de distribución asegurando estructura `{ distribucion, params }`.
 */
export const normalizarDistribucion = (distConfig, fallbackMedia = 0.1) => {
  if (!distConfig || typeof distConfig !== 'object') {
    return { distribucion: 'exponencial', params: { media: fallbackMedia } };
  }

  const distribucion = distConfig.distribucion || 'exponencial';
  const params = distConfig.params || {};

  if (distribucion === 'ninguna') {
    return { distribucion: 'ninguna', params: {} };
  }
  if (distribucion === 'uniforme') {
    return {
      distribucion: 'uniforme',
      params: {
        min: params.min ?? '',
        max: params.max ?? '',
      },
    };
  }
  if (distribucion === 'normal') {
    return {
      distribucion: 'normal',
      params: {
        media: params.media ?? '',
        desviacion: params.desviacion ?? '',
      },
    };
  }
  if (distribucion === 'constante') {
    return {
      distribucion: 'constante',
      params: {
        valor: params.valor ?? params.media ?? '',
      },
    };
  }
  return {
    distribucion: 'exponencial',
    params: {
      media: params.media ?? params.valor ?? '',
    },
  };
};

/**
 * Convierte todos los parámetros numéricos de una distribución entre 'horas' y 'minutos'.
 */
export const convertirDistribucionUnidad = (
  distConfig,
  desdeUnidad,
  haciaUnidad
) => {
  if (!distConfig || desdeUnidad === haciaUnidad) return distConfig;
  const { distribucion, params = {} } = distConfig;
  if (distribucion === 'ninguna') return distConfig;

  const nuevosParams = {};
  Object.entries(params).forEach(([k, v]) => {
    nuevosParams[k] = convertirValorTiempo(v, desdeUnidad, haciaUnidad);
  });

  return {
    ...distConfig,
    params: nuevosParams,
  };
};

/**
 * Adapta los parámetros al cambiar el tipo de distribución en el formulario.
 */
export const cambiarTipoDistribucion = (distActual, nuevoTipo) => {
  if (nuevoTipo === 'ninguna') {
    return { distribucion: 'ninguna', params: {} };
  }
  const mediaActual = calcularMediaDistribucion(distActual);
  const base = Number.isFinite(mediaActual) && mediaActual > 0 ? mediaActual : 0.1;

  if (nuevoTipo === 'uniforme') {
    return {
      distribucion: 'uniforme',
      params: {
        min: redondearLimpio(Math.max(MIN_TIEMPO_POSITIVO, base * 0.7), 4),
        max: redondearLimpio(Math.max(MIN_TIEMPO_POSITIVO * 2, base * 1.3), 4),
      },
    };
  }
  if (nuevoTipo === 'normal') {
    return {
      distribucion: 'normal',
      params: {
        media: redondearLimpio(base, 4),
        desviacion: redondearLimpio(Math.max(MIN_TIEMPO_POSITIVO, base * 0.2), 4),
      },
    };
  }
  if (nuevoTipo === 'constante') {
    return {
      distribucion: 'constante',
      params: { valor: redondearLimpio(base, 4) },
    };
  }
  return {
    distribucion: 'exponencial',
    params: { media: redondearLimpio(base, 4) },
  };
};

/**
 * Calcula la media esperada de una distribución en su unidad actual.
 */
export const calcularMediaDistribucion = (distConfig) => {
  if (!distConfig || distConfig.distribucion === 'ninguna') return 0;
  const p = distConfig.params || {};

  switch (distConfig.distribucion) {
    case 'uniforme': {
      const min = Number(p.min);
      const max = Number(p.max);
      if (!Number.isFinite(min) || !Number.isFinite(max)) return NaN;
      return (min + max) / 2;
    }
    case 'normal':
      return Number(p.media);
    case 'constante':
      return Number(p.valor);
    case 'exponencial':
    default:
      return Number(p.media);
  }
};

/**
 * Calcula la tasa equivalente (clientes por unidad de tiempo: cl/h o cl/min).
 */
export const calcularTasaEquivalente = (distConfig) => {
  const media = calcularMediaDistribucion(distConfig);
  if (!Number.isFinite(media) || media <= 0) return 0;
  return 1 / media;
};

/**
 * Valida los parámetros de una distribución continua.
 * @returns {string|null} Mensaje de error o null si es válida.
 */
export const validarDistribucion = (distConfig, { permitirNinguna = false } = {}) => {
  if (!distConfig) return 'Distribución requerida.';
  const { distribucion, params = {} } = distConfig;

  if (distribucion === 'ninguna') {
    return permitirNinguna ? null : 'Selecciona una distribución válida.';
  }

  if (distribucion === 'uniforme') {
    const min = Number(params.min);
    const max = Number(params.max);
    if (params.min === '' || !Number.isFinite(min) || min <= 0) {
      return 'El mínimo debe ser mayor a 0.';
    }
    if (params.max === '' || !Number.isFinite(max) || max <= 0) {
      return 'El máximo debe ser mayor a 0.';
    }
    if (min >= max) {
      return 'El mínimo debe ser menor al máximo.';
    }
    return null;
  }

  if (distribucion === 'normal') {
    const media = Number(params.media);
    const desv = Number(params.desviacion);
    if (params.media === '' || !Number.isFinite(media) || media <= 0) {
      return 'La media debe ser mayor a 0.';
    }
    if (params.desviacion === '' || !Number.isFinite(desv) || desv <= 0) {
      return 'La desviación estándar debe ser mayor a 0.';
    }
    return null;
  }

  if (distribucion === 'constante') {
    const valor = Number(params.valor);
    if (params.valor === '' || !Number.isFinite(valor) || valor <= 0) {
      return 'El valor fijo debe ser mayor a 0.';
    }
    return null;
  }

  // Exponencial
  const media = Number(params.media);
  if (params.media === '' || !Number.isFinite(media) || media <= 0) {
    return 'La media debe ser mayor a 0.';
  }
  return null;
};

/**
 * Formatea una distribución en texto compacto para tarjetas de resumen.
 */
export const formatearResumenDistribucion = (distConfig, sufijoUnidad = 'h') => {
  if (!distConfig || distConfig.distribucion === 'ninguna') {
    return 'Sin llegadas directas';
  }
  const { distribucion, params = {} } = distConfig;
  const label = LABELS_DISTRIBUCION[distribucion] || 'Exponencial';
  const fmt = (n) => {
    const num = Number(n);
    return Number.isFinite(num) ? String(redondearLimpio(num, 4)) : '-';
  };

  if (distribucion === 'uniforme') {
    return `${label} (${fmt(params.min)} - ${fmt(params.max)} ${sufijoUnidad})`;
  }
  if (distribucion === 'normal') {
    return `${label} (μ=${fmt(params.media)}, σ=${fmt(params.desviacion)} ${sufijoUnidad})`;
  }
  if (distribucion === 'constante') {
    return `${label} (${fmt(params.valor)} ${sufijoUnidad})`;
  }
  return `${label} (${fmt(params.media)} ${sufijoUnidad})`;
};

export const obtenerSufijoTiempo = (unidadTiempo) =>
  unidadTiempo === 'minutos' ? 'min' : 'h';

export const obtenerSufijoTasa = (unidadTiempo) =>
  unidadTiempo === 'minutos' ? 'cl/min' : 'cl/h';
