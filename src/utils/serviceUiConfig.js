/**
 * Constantes de presentación (iconos Material Symbols, abreviaturas, formato numérico
 * y badges semánticos) alineadas al sistema de diseño de la aplicación.
 */

const ICONOS_SERVICIOS_BASE = {
  envio_de_paquetes: 'package_2',
  reclamaciones_y_devoluciones: 'assignment_return',
  venta_de_sellos_y_sobres: 'mail',
  atencion_empresarial: 'business_center',
  postales_y_envios_especiales: 'markunread_mailbox',
};

export const ICONOS_SERVICIOS_DISPONIBLES = [
  { id: 'local_post_office', label: 'Oficina postal' },
  { id: 'package_2', label: 'Paquetes' },
  { id: 'assignment_return', label: 'Devoluciones' },
  { id: 'mail', label: 'Cartas y sellos' },
  { id: 'business_center', label: 'Empresarial' },
  { id: 'markunread_mailbox', label: 'Envíos especiales' },
  { id: 'support_agent', label: 'Atención' },
  { id: 'payments', label: 'Caja / Pagos' },
  { id: 'inventory_2', label: 'Depósito' },
  { id: 'verified_user', label: 'Verificación' },
];

/**
 * Retorna el icono Material Symbol de un servicio sin distinguir entre servicios demo y creados.
 * @param {string|object} servicioOKey - Objeto de servicio o clave interna.
 * @returns {string} Nombre del icono en Material Symbols Outlined.
 */
export const obtenerIconoServicio = (servicioOKey) => {
  if (servicioOKey && typeof servicioOKey === 'object') {
    if (servicioOKey.icon) return servicioOKey.icon;
    const key = servicioOKey.key || '';
    return ICONOS_SERVICIOS_BASE[key] || 'local_post_office';
  }
  return ICONOS_SERVICIOS_BASE[servicioOKey] || 'local_post_office';
};

/**
 * Genera una abreviatura corta legible a partir del nombre del servicio.
 * @param {string} nombre - Nombre legible del servicio.
 * @returns {string} Abreviatura en mayúsculas (máx. 5 caracteres).
 */
export const generarAbreviaturaServicio = (nombre) => {
  const palabras = String(nombre || '')
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0 && !['de', 'y', 'el', 'la', 'los', 'las', 'en'].includes(p.toLowerCase()));

  if (palabras.length === 0) return 'SRV';
  if (palabras.length === 1) return palabras[0].slice(0, 4).toUpperCase();
  return palabras
    .map((p) => p[0].toUpperCase())
    .join('')
    .slice(0, 5);
};

/**
 * Formatea un entero legible usando separador de miles local.
 * @param {number} valor - Valor numérico a formatear.
 * @returns {string} Texto formateado.
 */
export const formatearEntero = (valor) => {
  if (typeof valor !== 'number' || Number.isNaN(valor)) {
    return '0';
  }
  return Math.round(valor).toLocaleString('es-AR');
};

/**
 * Formatea un número decimal de forma compacta.
 * @param {number} valor - Valor numérico.
 * @param {number} [decimales=2] - Máximo de decimales.
 * @returns {string} Número formateado o '-'.
 */
export const formatearDecimal = (valor, decimales = 2) => {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return '-';
  return valor.toLocaleString('es-AR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimales,
  });
};

/**
 * Determina las clases semánticas de la píldora de ocupación según el porcentaje.
 * @param {number} porcentaje - Porcentaje de ocupación en [0, 100].
 * @returns {string} Clases Tailwind para el contenedor de badge.
 */
export const obtenerClasesBadgeOcupacion = (porcentaje) => {
  if (porcentaje >= 99) {
    return 'bg-light-error-container text-light-on-error-container';
  }
  if (porcentaje >= 90) {
    return 'bg-warning-container text-on-warning-container';
  }
  return 'bg-success-container text-on-success-container';
};
