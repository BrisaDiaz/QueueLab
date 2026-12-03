/**
 * Constantes de presentación (iconos Material Symbols, formato numérico y badges)
 * alineadas al sistema de diseño de la aplicación.
 */

const ICONOS_SERVICIOS_BASE = {
  envio_de_paquetes: 'package_2',
  reclamaciones_y_devoluciones: 'assignment_return',
  venta_de_sellos_y_sobres: 'mail',
  atencion_empresarial: 'business_center',
  postales_y_envios_especiales: 'markunread_mailbox',
};

/**
 * Retorna el nombre del icono Material Symbol correspondiente a un servicio.
 * @param {string} servicioKey - Clave interna del servicio.
 * @param {boolean} [esPersonalizado=false] - Si el servicio fue creado por el usuario.
 * @returns {string} Nombre del icono en Material Symbols Outlined.
 */
export const obtenerIconoServicio = (servicioKey, esPersonalizado = false) => {
  if (esPersonalizado) {
    return 'compare_arrows';
  }
  return ICONOS_SERVICIOS_BASE[servicioKey] || 'local_post_office';
};

/**
 * Formatea un entero o decimal legible usando separador de miles local.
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
