/**
 * Configuración base, valores por defecto de simulación y catálogo de servicios demo
 * alineados al modelo unificado (todos los servicios tratados en igualdad de condiciones).
 */
import {
  convertirDistribucionUnidad,
  crearDistribucionPorDefecto,
} from '../utils/distributions.js';

/** Claves históricas mantenidas por compatibilidad transitoria durante la migración. */
export const serviciosIniciales = [
  'envio_de_paquetes',
  'reclamaciones_y_devoluciones',
  'venta_de_sellos_y_sobres',
  'atencion_empresarial',
  'postales_y_envios_especiales',
];

/** Mapeo histórico de nombres legibles a claves internas. */
export const mapeoServiciosIniciales = {
  'Envío de paquetes': 'envio_de_paquetes',
  'Reclamaciones y devoluciones': 'reclamaciones_y_devoluciones',
  'Venta de sellos y sobres': 'venta_de_sellos_y_sobres',
  'Atención empresarial': 'atencion_empresarial',
  'Postales y envíos especiales': 'postales_y_envios_especiales',
};

/** Abreviaturas base usadas en encabezados compactos y vector de estado. */
export const abreviaciones = {
  envio_de_paquetes: 'EP',
  reclamaciones_y_devoluciones: 'RyD',
  venta_de_sellos_y_sobres: 'VSyS',
  atencion_empresarial: 'AE',
  postales_y_envios_especiales: 'PyEE',
};

/** Parámetros globales por defecto de la simulación. */
export const SIMULACION_POR_DEFECTO = {
  cantidad_de_filas: 10000,
  filas_a_mostrar: 300,
  fila_desde: 1,
  tiempo_simulacion: 12,
  hora_desde: 0,
  tipo_simulacion: 'filas',
  unidad_tiempo: 'horas',
  capacidad_global_sistema: {
    habilitada: false,
    capacidad: 100,
  },
};

/** Parámetros históricos para migración de configuraciones previas. */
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

/** Plantilla base mantenida para compatibilidad durante migración. */
export const plantillaConfig = {
  simulacion: { ...SIMULACION_POR_DEFECTO },
  servicios: { ...configInicial },
};

/** Alias mantenido por compatibilidad. */
export const plantillaCofig = plantillaConfig;

/**
 * Normaliza un nombre libre de servicio a una clave snake_case sin acentos.
 * @param {string} nombre - Nombre ingresado por el usuario.
 * @returns {string} Clave normalizada para usar como identificador interno.
 */
export const generarServicioKey = (nombre) => {
  return String(nombre || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
};

/**
 * Obtiene el nombre legible para mostrar a partir de la clave de un servicio.
 * @param {string} servicioKey - Clave interna del servicio.
 * @returns {string} Nombre formateado del servicio.
 */
export const obtenerNombreServicio = (servicioKey) => {
  if (!servicioKey) return '';
  if (configInicial[servicioKey]?.nombre) {
    return configInicial[servicioKey].nombre;
  }
  const nombre = String(servicioKey).replace(/_/g, ' ');
  return nombre.charAt(0).toUpperCase() + nombre.slice(1).toLowerCase();
};

/**
 * Resuelve la clave interna de un servicio a partir de su nombre o clave.
 * @param {string} nombreServicio - Clave existente o nombre legible del servicio.
 * @returns {string} Clave interna correspondiente.
 */
export const obtenerClaveServicio = (nombreServicio) => {
  if (serviciosIniciales.includes(nombreServicio)) return nombreServicio;
  if (mapeoServiciosIniciales[nombreServicio]) {
    return mapeoServiciosIniciales[nombreServicio];
  }
  return generarServicioKey(nombreServicio);
};

/**
 * Construye una cola demo base convertida a la unidad indicada.
 */
const construirColaDemo = (id, nombre, prioridad, porcentaje, unidadTiempo) => ({
  id,
  nombre,
  prioridad,
  porcentaje_clientes: porcentaje,
  disciplina: 'FIFO',
  capacidad_habilitada: false,
  capacidad_maxima: 20,
  abandono_habilitado: false,
  abandono_dist: crearDistribucionPorDefecto('exponencial', 0.5, unidadTiempo),
  tiempo_disconformidad_habilitado: false,
  disconformidad_dist: crearDistribucionPorDefecto(
    'constante',
    0.25,
    unidadTiempo
  ),
});

/**
 * Construye los 5 servicios de demostración de la oficina postal en el esquema unificado.
 * @param {'horas'|'minutos'} [unidadTiempo='horas'] - Unidad activa en la UI.
 * @returns {Array<object>} Lista de servicios de demostración listos para usar.
 */
export const crearServiciosDemo = (unidadTiempo = 'horas') => {
  const crearDistExp = (mediaHoras) =>
    convertirDistribucionUnidad(
      { distribucion: 'exponencial', params: { media: mediaHoras } },
      'horas',
      unidadTiempo
    );

  const definiciones = [
    {
      id: 'srv_demo_1',
      nombre: 'Envío de paquetes',
      icon: 'package_2',
      mediaLlegada: 0.04,
      cantidadServidores: 3,
      mediaAtencion: 0.1,
      colas: [
        construirColaDemo(
          'cola_demo_1_1',
          'Cola Principal',
          1,
          100,
          unidadTiempo
        ),
      ],
    },
    {
      id: 'srv_demo_2',
      nombre: 'Reclamaciones y devoluciones',
      icon: 'assignment_return',
      mediaLlegada: 0.07,
      cantidadServidores: 2,
      mediaAtencion: 0.14,
      colas: [
        construirColaDemo(
          'cola_demo_2_1',
          'Cola Principal',
          1,
          100,
          unidadTiempo
        ),
      ],
    },
    {
      id: 'srv_demo_3',
      nombre: 'Venta de sellos y sobres',
      icon: 'mail',
      mediaLlegada: 0.03,
      cantidadServidores: 3,
      mediaAtencion: 0.06,
      colas: [
        construirColaDemo(
          'cola_demo_3_1',
          'Cola Principal',
          1,
          100,
          unidadTiempo
        ),
      ],
    },
    {
      id: 'srv_demo_4',
      nombre: 'Atención empresarial',
      icon: 'business_center',
      mediaLlegada: 0.1,
      cantidadServidores: 2,
      mediaAtencion: 0.2,
      colas: [
        construirColaDemo(
          'cola_demo_4_1',
          'Cola Principal',
          1,
          100,
          unidadTiempo
        ),
      ],
    },
    {
      id: 'srv_demo_5',
      nombre: 'Postales y envíos especiales',
      icon: 'markunread_mailbox',
      mediaLlegada: 0.13,
      cantidadServidores: 2,
      mediaAtencion: 0.33,
      colas: [
        construirColaDemo(
          'cola_demo_5_1',
          'Cola Prioritaria',
          1,
          40,
          unidadTiempo
        ),
        construirColaDemo(
          'cola_demo_5_2',
          'Cola Estándar',
          2,
          60,
          unidadTiempo
        ),
      ],
    },
  ];

  return definiciones.map((def) => ({
    id: def.id,
    key: generarServicioKey(def.nombre),
    nombre: def.nombre,
    icon: def.icon,
    llegadas: crearDistExp(def.mediaLlegada),
    prioridad_preemptiva: false,
    colas: def.colas,
    tipos_solicitud_habilitado: false,
    tipos_solicitud: [],
    servidores: {
      modo: 'homogeneo',
      cantidad: def.cantidadServidores,
      distribucion_atencion: crearDistExp(def.mediaAtencion),
      heterogeneos: [],
    },
    interrupciones: [],
    servicios_subsiguientes: [],
  }));
};
