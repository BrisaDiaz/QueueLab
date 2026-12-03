/**
 * Configuración inicial, catálogos de servicios predefinidos y utilidades
 * de normalización de claves y nombres de servicios.
 */

/** Claves de los cinco servicios iniciales de la oficina postal. */
export const serviciosIniciales = [
  'envio_de_paquetes',
  'reclamaciones_y_devoluciones',
  'venta_de_sellos_y_sobres',
  'atencion_empresarial',
  'postales_y_envios_especiales',
];

/** Mapeo de nombres legibles de servicios iniciales a sus claves internas. */
export const mapeoServiciosIniciales = {
  'Envío de paquetes': 'envio_de_paquetes',
  'Reclamaciones y devoluciones': 'reclamaciones_y_devoluciones',
  'Venta de sellos y sobres': 'venta_de_sellos_y_sobres',
  'Atención empresarial': 'atencion_empresarial',
  'Postales y envíos especiales': 'postales_y_envios_especiales',
};

/** Abreviaturas base usadas en nombres de eventos y columnas derivadas. */
export const abreviaciones = {
  envio_de_paquetes: 'EP',
  reclamaciones_y_devoluciones: 'RyD',
  venta_de_sellos_y_sobres: 'VSyS',
  atencion_empresarial: 'AE',
  postales_y_envios_especiales: 'PyEE',
};

/** Parámetros por defecto de los servicios iniciales (tasas en clientes/hora). */
export const configInicial = {
  envio_de_paquetes: {
    nombre: 'Envío de paquetes',
    key: 'envio_de_paquetes',
    es_inicial: true,
    tasa_de_atencion: 10,
    tasa_de_llegada: 25,
    cantidad_de_servidores: 3,
  },
  reclamaciones_y_devoluciones: {
    nombre: 'Reclamaciones y devoluciones',
    key: 'reclamaciones_y_devoluciones',
    es_inicial: true,
    tasa_de_atencion: 7,
    tasa_de_llegada: 15,
    cantidad_de_servidores: 2,
  },
  venta_de_sellos_y_sobres: {
    nombre: 'Venta de sellos y sobres',
    key: 'venta_de_sellos_y_sobres',
    es_inicial: true,
    tasa_de_atencion: 18,
    tasa_de_llegada: 30,
    cantidad_de_servidores: 3,
  },
  atencion_empresarial: {
    nombre: 'Atención empresarial',
    key: 'atencion_empresarial',
    es_inicial: true,
    tasa_de_atencion: 5,
    tasa_de_llegada: 10,
    cantidad_de_servidores: 2,
  },
  postales_y_envios_especiales: {
    nombre: 'Postales y envíos especiales',
    key: 'postales_y_envios_especiales',
    es_inicial: true,
    tasa_de_atencion: 3,
    tasa_de_llegada: 8,
    cantidad_de_servidores: 1,
  },
};

/** Plantilla base de configuración para inicializar el formulario principal. */
export const plantillaConfig = {
  simulacion: {
    cantidad_de_filas: 10000,
    filas_a_mostrar: 300,
    fila_desde: 1,
    tipo_simulacion: 'fila',
  },
  servicios: {
    ...configInicial,
  },
};

/** Alias mantenido por compatibilidad con componentes existentes. */
export const plantillaCofig = plantillaConfig;

/**
 * Obtiene el nombre legible para mostrar a partir de la clave de un servicio.
 * @param {string} servicioKey - Clave interna del servicio (o nombre conocido).
 * @returns {string} Nombre formateado del servicio.
 */
export const obtenerNombreServicio = (servicioKey) => {
  if (!servicioKey) {
    return '';
  }

  if (configInicial[servicioKey]?.nombre) {
    return configInicial[servicioKey].nombre;
  }

  // Fallback para claves personalizadas: convierte snake_case a formato oración
  const nombre = servicioKey.replace(/_/g, ' ');
  return nombre.charAt(0).toUpperCase() + nombre.slice(1).toLowerCase();
};

/**
 * Normaliza un nombre libre de servicio a una clave snake_case sin acentos.
 * @param {string} nombre - Nombre ingresado por el usuario.
 * @returns {string} Clave normalizada para usar como identificador interno.
 */
export const generarServicioKey = (nombre) => {
  return nombre
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
};

/**
 * Resuelve la clave interna de un servicio a partir de su nombre o clave.
 * @param {string} nombreServicio - Clave existente o nombre legible del servicio.
 * @returns {string} Clave interna correspondiente.
 */
export const obtenerClaveServicio = (nombreServicio) => {
  if (serviciosIniciales.includes(nombreServicio)) {
    return nombreServicio;
  }

  if (mapeoServiciosIniciales[nombreServicio]) {
    return mapeoServiciosIniciales[nombreServicio];
  }

  return generarServicioKey(nombreServicio);
};
