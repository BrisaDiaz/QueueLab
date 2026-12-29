/**
 * Esquema canónico de configuración, normalizadores, conversión de unidades,
 * validadores (errores bloqueantes y advertencias no bloqueantes) y serialización
 * para el motor de simulación en horas.
 */
import {
  SIMULACION_POR_DEFECTO,
  crearServiciosDemo,
  generarServicioKey,
  obtenerClaveServicio,
} from '../services/config.js';
import {
  calcularMediaDistribucion,
  convertirDistribucionUnidad,
  convertirValorTiempo,
  crearDistribucionPorDefecto,
  normalizarDistribucion,
  redondearLimpio,
  validarDistribucion,
} from './distributions.js';

const TOLERANCIA_PCT = 0.05;

let contadorIds = 0;

/**
 * Genera un identificador único estable para nuevas entidades de configuración.
 * @param {string} [prefijo='id'] - Prefijo semántico del identificador.
 * @returns {string} Identificador único.
 */
export const generarId = (prefijo = 'id') => {
  contadorIds += 1;
  return `${prefijo}_${Date.now().toString(36)}_${contadorIds}`;
};

/** Crea una cola por defecto en la unidad indicada. */
export const crearColaPorDefecto = (
  index = 0,
  unidadTiempo = 'horas',
  overrides = {}
) => ({
  id: generarId('cola'),
  nombre: index === 0 ? 'Cola Principal' : `Cola ${index + 1}`,
  prioridad: index + 1,
  porcentaje_clientes: index === 0 ? 100 : 0,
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
  ...overrides,
});

/** Crea un tipo de solicitud por defecto. */
export const crearTipoSolicitudPorDefecto = (index = 0, overrides = {}) => ({
  id: generarId('sol'),
  nombre: index === 0 ? 'Estándar' : `Solicitud ${index + 1}`,
  porcentaje: index === 0 ? 100 : 0,
  ...overrides,
});

/** Crea un servidor individual (modo heterogéneo) por defecto. */
export const crearServidorIndividualPorDefecto = (
  index = 0,
  unidadTiempo = 'horas',
  solicitudIds = [],
  colaIds = [],
  overrides = {}
) => ({
  id: generarId('srv_het'),
  nombre: `Servidor ${index + 1}`,
  distribucion_atencion: crearDistribucionPorDefecto(
    'exponencial',
    0.1,
    unidadTiempo
  ),
  capacidad_colas_habilitada: false,
  colas_asignadas_ids: [...colaIds],
  tipos_solicitud_habilitados_ids: [...solicitudIds],
  usar_tiempo_por_solicitud: false,
  tiempos_por_solicitud: {},
  ...overrides,
});

/** Crea un tramo de duración probabilística para interrupciones. */
export const crearTramoProbabilisticoPorDefecto = (
  unidadTiempo = 'horas',
  probabilidad = 100,
  mediaHoras = 0.25
) => ({
  id: generarId('dur'),
  probabilidad,
  dist: crearDistribucionPorDefecto('constante', mediaHoras, unidadTiempo),
});

/** Crea una interrupción por defecto (local, polivalente o global). */
export const crearInterrupcionPorDefecto = (
  unidadTiempo = 'horas',
  overrides = {}
) => ({
  id: generarId('int'),
  nombre: 'Interrupción programada',
  modo_programacion: 'periodica',
  primera_ocurrencia_dist: crearDistribucionPorDefecto(
    'constante',
    2,
    unidadTiempo
  ),
  intervalo_dist: crearDistribucionPorDefecto('exponencial', 4, unidadTiempo),
  duracion_tipo: 'constante',
  duracion_dist: crearDistribucionPorDefecto('constante', 0.25, unidadTiempo),
  duracion_probabilidades: [
    crearTramoProbabilisticoPorDefecto(unidadTiempo, 100, 0.25),
  ],
  prioridad_interrupcion: 'no_preemptiva',
  servidores_afectados_ids: [],
  servidores_contingencia_ids: [],
  servidores_suplencia_ids: [],
  servicios_afectados_ids: [],
  ...overrides,
});

/** Crea una regla de derivación subsiguiente por defecto. */
export const crearDerivacionPorDefecto = (overrides = {}) => ({
  id: generarId('der'),
  servicio_destino_id: '',
  probabilidad: 100,
  modo_ruteo_colas: 'especifica',
  cola_destino_id: '',
  distribucion_colas: {},
  ...overrides,
});

/** Crea un servicio completo por defecto (esquema unificado). */
export const crearServicioPorDefecto = (
  unidadTiempo = 'horas',
  overrides = {}
) => {
  const id = overrides.id || generarId('srv');
  const nombre = overrides.nombre || 'Nuevo Servicio';
  return {
    id,
    key: overrides.key || generarServicioKey(nombre) || id,
    nombre,
    icon: overrides.icon || 'storefront',
    llegadas: crearDistribucionPorDefecto('exponencial', 0.1, unidadTiempo),
    prioridad_preemptiva: false,
    colas: [crearColaPorDefecto(0, unidadTiempo)],
    tipos_solicitud_habilitado: false,
    tipos_solicitud: [],
    servidores: {
      modo: 'homogeneo',
      cantidad: 1,
      distribucion_atencion: crearDistribucionPorDefecto(
        'exponencial',
        0.1,
        unidadTiempo,
      ),
      usar_tiempo_por_solicitud: false,
      tiempos_por_solicitud: {},
      heterogeneos: [],
    },
    interrupciones: [],
    servicios_subsiguientes: [],
    ...overrides,
  };
};

/** Crea una asignación servicio-polivalente por defecto. */
export const crearAsignacionPolivalentePorDefecto = (
  servicioId = '',
  unidadTiempo = 'horas',
  prioridad = 1,
  overrides = {}
) => ({
  id: generarId('asig'),
  servicio_id: servicioId,
  prioridad,
  colas_ids: [],
  tipos_solicitud_ids: [],
  usar_tiempo_por_solicitud: false,
  distribucion_atencion: crearDistribucionPorDefecto(
    'exponencial',
    0.1,
    unidadTiempo
  ),
  tiempos_por_solicitud: {},
  ...overrides,
});

/** Crea un servidor polivalente por defecto. */
export const crearServidorPolivalentePorDefecto = (
  index = 0,
  unidadTiempo = 'horas',
  overrides = {}
) => ({
  id: generarId('pol'),
  nombre: `Servidor Polivalente ${index + 1}`,
  activo: true,
  prioridad_preemptiva: false,
  tiempo_traslado_habilitado: true,
  distribucion_traslado: crearDistribucionPorDefecto(
    'constante',
    0.02,
    unidadTiempo
  ),
  asignaciones: [],
  interrupciones: [],
  ...overrides,
});

/** Crea una interrupción global por defecto. */
export const crearInterrupcionGlobalPorDefecto = (
  unidadTiempo = 'horas',
  overrides = {}
) => ({
  ...crearInterrupcionPorDefecto(unidadTiempo, {
    nombre: 'Corte general de sistema',
  }),
  alcance: 'todos',
  servicios_ids: [],
  afecta_polivalentes: true,
  ...overrides,
});

/** Normaliza los parámetros globales de simulación. */
export const normalizarSimulacionEstado = (simulacion = {}) => {
  const capVal = simulacion.capacidad_global_sistema?.capacidad;
  const capHabilitada =
    simulacion.capacidad_global_sistema?.habilitada ??
    (capVal !== '' && capVal !== null && capVal !== undefined);

  return {
    ...SIMULACION_POR_DEFECTO,
    ...simulacion,
    tipo_simulacion:
      simulacion.tipo_simulacion === 'tiempo' ? 'tiempo' : 'filas',
    unidad_tiempo: simulacion.unidad_tiempo === 'minutos' ? 'minutos' : 'horas',
    capacidad_global_sistema: {
      habilitada: Boolean(capHabilitada),
      capacidad:
        capVal === '' || capVal === null || capVal === undefined
          ? ''
          : Number(capVal),
    },
  };
};

const normalizarInterrupcionEstado = (interrupcion = {}, unidadTiempo = 'horas') => {
  const durProb = Array.isArray(interrupcion.duracion_probabilidades)
    ? interrupcion.duracion_probabilidades.map((t) => ({
        id: t.id || generarId('dur'),
        probabilidad: Number.isFinite(Number(t.probabilidad))
          ? Number(t.probabilidad)
          : 0,
        dist: normalizarDistribucion(t.dist, 0.25),
      }))
    : [crearTramoProbabilisticoPorDefecto(unidadTiempo, 100, 0.25)];

  return {
    id: interrupcion.id || generarId('int'),
    nombre: interrupcion.nombre || 'Interrupción programada',
    modo_programacion:
      interrupcion.modo_programacion === 'unica' ? 'unica' : 'periodica',
    primera_ocurrencia_dist: normalizarDistribucion(
      interrupcion.primera_ocurrencia_dist,
      2
    ),
    intervalo_dist: normalizarDistribucion(interrupcion.intervalo_dist, 4),
    duracion_tipo: ['constante', 'aleatoria', 'probabilistica', 'permanente'].includes(
      interrupcion.duracion_tipo
    )
      ? interrupcion.duracion_tipo
      : 'constante',
    duracion_dist: normalizarDistribucion(interrupcion.duracion_dist, 0.25),
    duracion_probabilidades: durProb,
    prioridad_interrupcion:
      interrupcion.prioridad_interrupcion === 'preemptiva'
        ? 'preemptiva'
        : 'no_preemptiva',
    servidores_afectados_ids: Array.isArray(interrupcion.servidores_afectados_ids)
      ? interrupcion.servidores_afectados_ids
      : [],
    servidores_contingencia_ids: Array.isArray(
      interrupcion.servidores_contingencia_ids
    )
      ? interrupcion.servidores_contingencia_ids
      : [],
    servidores_suplencia_ids: Array.isArray(interrupcion.servidores_suplencia_ids)
      ? interrupcion.servidores_suplencia_ids
      : [],
    servicios_afectados_ids: Array.isArray(interrupcion.servicios_afectados_ids)
      ? interrupcion.servicios_afectados_ids
      : [],
  };
};

/**
 * Normaliza un servicio (actual o legado) al esquema unificado sin campos What-If.
 */
export const normalizarServicioEstado = (servicio = {}, unidadTiempo = 'horas') => {
  // Detectar si viene del formato legado (tasa_de_llegada / tasa_de_atencion)
  const esLegado =
    servicio.llegadas === undefined &&
    servicio.tasa_de_llegada !== undefined;

  if (esLegado) {
    const tasaLleg = Number(servicio.tasa_de_llegada) || 10;
    const tasaAt = Number(servicio.tasa_de_atencion) || 10;
    const cantSrv = Math.max(1, parseInt(servicio.cantidad_de_servidores, 10) || 1);
    const key = servicio.key || obtenerClaveServicio(servicio.nombre || 'servicio');
    const base = crearServicioPorDefecto(unidadTiempo, {
      id: servicio.id || `srv_${key}`,
      key,
      nombre: servicio.nombre || 'Servicio',
      llegadas: convertirDistribucionUnidad(
        { distribucion: 'exponencial', params: { media: redondearLimpio(1 / tasaLleg, 4) } },
        'horas',
        unidadTiempo
      ),
      servidores: {
        modo: 'homogeneo',
        cantidad: cantSrv,
        distribucion_atencion: convertirDistribucionUnidad(
          { distribucion: 'exponencial', params: { media: redondearLimpio(1 / tasaAt, 4) } },
          'horas',
          unidadTiempo
        ),
        heterogeneos: [],
      },
    });
    return base;
  }

  const colas =
    Array.isArray(servicio.colas) && servicio.colas.length > 0
      ? servicio.colas.map((cola, idx) => ({
          id: cola.id || generarId('cola'),
          nombre: cola.nombre || `Cola ${idx + 1}`,
          prioridad: Number.isFinite(Number(cola.prioridad))
            ? Number(cola.prioridad)
            : idx + 1,
          porcentaje_clientes:
            cola.porcentaje_clientes === '' ? '' : Number(cola.porcentaje_clientes ?? 0),
          disciplina: cola.disciplina === 'LIFO' ? 'LIFO' : 'FIFO',
          capacidad_habilitada: Boolean(cola.capacidad_habilitada),
          capacidad_maxima:
            cola.capacidad_maxima === '' ? '' : Number(cola.capacidad_maxima ?? 20),
          abandono_habilitado: Boolean(cola.abandono_habilitado),
          abandono_dist: normalizarDistribucion(cola.abandono_dist, 0.5),
          tiempo_disconformidad_habilitado: Boolean(
            cola.tiempo_disconformidad_habilitado
          ),
          disconformidad_dist: normalizarDistribucion(
            cola.disconformidad_dist,
            0.25
          ),
        }))
      : [crearColaPorDefecto(0, unidadTiempo)];

  const tiposSolicitud = Array.isArray(servicio.tipos_solicitud)
    ? servicio.tipos_solicitud.map((sol, idx) => ({
        id: sol.id || generarId('sol'),
        nombre: sol.nombre || `Solicitud ${idx + 1}`,
        porcentaje: sol.porcentaje === '' ? '' : Number(sol.porcentaje ?? 0),
      }))
    : [];

  const srvObj = servicio.servidores || {};
  const tiemposHomogeneoNormalizados = {};
  if (
    srvObj.tiempos_por_solicitud &&
    typeof srvObj.tiempos_por_solicitud === 'object'
  ) {
    Object.entries(srvObj.tiempos_por_solicitud).forEach(([solId, dist]) => {
      tiemposHomogeneoNormalizados[solId] = normalizarDistribucion(dist, 0.1);
    });
  }
  const heterogeneos = Array.isArray(srvObj.heterogeneos)
    ? srvObj.heterogeneos.map((h, idx) => {
        const tiemposNormalizados = {};
        if (h.tiempos_por_solicitud && typeof h.tiempos_por_solicitud === 'object') {
          Object.entries(h.tiempos_por_solicitud).forEach(([solId, dist]) => {
            tiemposNormalizados[solId] = normalizarDistribucion(dist, 0.1);
          });
        }
        return {
          id: h.id || generarId('srv_het'),
          nombre: h.nombre || `Servidor ${idx + 1}`,
          distribucion_atencion: normalizarDistribucion(
            h.distribucion_atencion,
            0.1
          ),
          capacidad_colas_habilitada: Boolean(h.capacidad_colas_habilitada),
          colas_asignadas_ids: Array.isArray(h.colas_asignadas_ids)
            ? h.colas_asignadas_ids
            : colas.map((c) => c.id),
          tipos_solicitud_habilitados_ids: Array.isArray(
            h.tipos_solicitud_habilitados_ids
          )
            ? h.tipos_solicitud_habilitados_ids
            : tiposSolicitud.map((s) => s.id),
          usar_tiempo_por_solicitud: Boolean(h.usar_tiempo_por_solicitud),
          tiempos_por_solicitud: tiemposNormalizados,
        };
      })
    : [];

  const interrupciones = Array.isArray(servicio.interrupciones)
    ? servicio.interrupciones.map((i) =>
        normalizarInterrupcionEstado(i, unidadTiempo)
      )
    : [];

  const derivaciones = Array.isArray(servicio.servicios_subsiguientes)
    ? servicio.servicios_subsiguientes.map((d) => ({
        id: d.id || generarId('der'),
        servicio_destino_id: d.servicio_destino_id || '',
        probabilidad:
          d.probabilidad === '' ? '' : Number(d.probabilidad ?? 0),
        modo_ruteo_colas:
          d.modo_ruteo_colas === 'distribucion' ? 'distribucion' : 'especifica',
        cola_destino_id: d.cola_destino_id || '',
        distribucion_colas:
          d.distribucion_colas && typeof d.distribucion_colas === 'object'
            ? { ...d.distribucion_colas }
            : {},
      }))
    : [];

  const id = servicio.id || generarId('srv');
  const nombre = servicio.nombre || 'Servicio';

  return {
    id,
    key: servicio.key || generarServicioKey(nombre) || id,
    nombre,
    icon: servicio.icon || 'storefront',
    llegadas: normalizarDistribucion(servicio.llegadas, 0.1),
    prioridad_preemptiva: Boolean(servicio.prioridad_preemptiva),
    colas,
    tipos_solicitud_habilitado:
      Boolean(servicio.tipos_solicitud_habilitado) || tiposSolicitud.length > 0,
    tipos_solicitud: tiposSolicitud,
    servidores: {
      modo: srvObj.modo === 'heterogeneo' ? 'heterogeneo' : 'homogeneo',
      cantidad:
        srvObj.cantidad === ''
          ? ''
          : Math.max(
              0,
              Number.isFinite(parseInt(srvObj.cantidad, 10))
                ? parseInt(srvObj.cantidad, 10)
                : 1
            ),
      distribucion_atencion: normalizarDistribucion(
        srvObj.distribucion_atencion,
        0.1,
      ),
      usar_tiempo_por_solicitud: Boolean(srvObj.usar_tiempo_por_solicitud),
      tiempos_por_solicitud: tiemposHomogeneoNormalizados,
      heterogeneos,
    },
    interrupciones,
    servicios_subsiguientes: derivaciones,
  };
};

/** Normaliza un servidor polivalente. */
export const normalizarPolivalenteEstado = (
  pol = {},
  index = 0,
  unidadTiempo = 'horas'
) => ({
  id: pol.id || generarId('pol'),
  nombre: pol.nombre || `Servidor Polivalente ${index + 1}`,
  activo: pol.activo !== undefined ? Boolean(pol.activo) : true,
  prioridad_preemptiva: Boolean(pol.prioridad_preemptiva),
  tiempo_traslado_habilitado:
    pol.tiempo_traslado_habilitado !== undefined
      ? Boolean(pol.tiempo_traslado_habilitado)
      : true,
  distribucion_traslado: normalizarDistribucion(pol.distribucion_traslado, 0.02),
  asignaciones: Array.isArray(pol.asignaciones)
    ? pol.asignaciones.map((asig, idx) => {
        const tiemposPorSol = {};
        if (
          asig.tiempos_por_solicitud &&
          typeof asig.tiempos_por_solicitud === 'object'
        ) {
          Object.entries(asig.tiempos_por_solicitud).forEach(([solId, dist]) => {
            tiemposPorSol[solId] = normalizarDistribucion(dist, 0.1);
          });
        }
        return {
          id: asig.id || generarId('asig'),
          servicio_id: asig.servicio_id || '',
          prioridad: Number.isFinite(Number(asig.prioridad))
            ? Number(asig.prioridad)
            : idx + 1,
          colas_ids: Array.isArray(asig.colas_ids) ? asig.colas_ids : [],
          tipos_solicitud_ids: Array.isArray(asig.tipos_solicitud_ids)
            ? asig.tipos_solicitud_ids
            : [],
          usar_tiempo_por_solicitud: Boolean(asig.usar_tiempo_por_solicitud),
          distribucion_atencion: normalizarDistribucion(
            asig.distribucion_atencion,
            0.1
          ),
          tiempos_por_solicitud: tiemposPorSol,
        };
      })
    : [],
  interrupciones: Array.isArray(pol.interrupciones)
    ? pol.interrupciones.map((i) =>
        normalizarInterrupcionEstado(i, unidadTiempo)
      )
    : [],
});

/** Normaliza una interrupción global. */
export const normalizarInterrupcionGlobalEstado = (
  interrupcion = {},
  unidadTiempo = 'horas'
) => ({
  ...normalizarInterrupcionEstado(interrupcion, unidadTiempo),
  alcance: interrupcion.alcance === 'seleccion' ? 'seleccion' : 'todos',
  servicios_ids: Array.isArray(interrupcion.servicios_ids)
    ? interrupcion.servicios_ids
    : [],
  afecta_polivalentes:
    interrupcion.afecta_polivalentes !== undefined
      ? Boolean(interrupcion.afecta_polivalentes)
      : true,
});

/** Alias de compatibilidad hacia atrás para estado inicial demo. */
export const crearServiciosInicialesEstado = () => crearServiciosDemo('horas');

/** Alias de compatibilidad para esquema anterior. */
export const crearConfigEspecialPorDefecto = () => ({});

/** Cuenta cuántos servidores dedicados efectivos tiene un servicio. */
export const contarServidoresDedicados = (servicio) => {
  const srv = servicio?.servidores || {};
  if (srv.modo === 'heterogeneo') {
    return (srv.heterogeneos || []).length;
  }
  const cant = parseInt(srv.cantidad, 10);
  return Number.isNaN(cant) ? 0 : Math.max(0, cant);
};

/** Cuenta cuántos servidores polivalentes activos tienen asignado un servicio. */
export const contarPolivalentesAsignadosAServicio = (
  servicioId,
  servidoresPolivalentes = []
) =>
  (servidoresPolivalentes || []).filter(
    (p) =>
      p.activo !== false &&
      (p.asignaciones || []).some((a) => a.servicio_id === servicioId)
  ).length;

/**
 * Obtiene la lista explícita de servidores dedicados de un servicio
 * con IDs determinísticos en modo homogéneo e IDs propios en modo heterogéneo.
 */
export const obtenerServidoresDelServicio = (servicio) => {
  if (!servicio) return [];
  const srv = servicio.servidores || {};
  if (srv.modo === 'heterogeneo') {
    return (srv.heterogeneos || []).map((h, idx) => ({
      id: h.id,
      nombre: h.nombre || `Servidor ${idx + 1}`,
      servicioId: servicio.id,
      servicioNombre: servicio.nombre,
      esHeterogeneo: true,
      esPolivalente: false,
      indice: idx,
      servidor: h,
    }));
  }

  const cantidad = Math.max(0, parseInt(srv.cantidad, 10) || 0);
  return Array.from({ length: cantidad }, (_, idx) => ({
    id: `${servicio.id}::srv_${idx + 1}`,
    nombre: `Servidor ${idx + 1}`,
    servicioId: servicio.id,
    servicioNombre: servicio.nombre,
    esHeterogeneo: false,
    esPolivalente: false,
    indice: idx,
    servidor: null,
  }));
};

/**
 * Obtiene la lista completa de todos los servidores del sistema (dedicados + polivalentes).
 */
export const obtenerTodosLosServidoresSistema = (
  servicios = [],
  servidoresPolivalentes = []
) => {
  const dedicados = servicios.flatMap((servicio) =>
    obtenerServidoresDelServicio(servicio).map((s) => ({
      ...s,
      etiquetaCompleta: `${servicio.nombre} · ${s.nombre}`,
    }))
  );

  const polivalentes = (servidoresPolivalentes || [])
    .filter((p) => p.activo !== false)
    .map((pol) => ({
      id: pol.id,
      nombre: pol.nombre,
      servicioId: null,
      servicioNombre: 'Polivalente',
      esHeterogeneo: false,
      esPolivalente: true,
      polivalente: pol,
      etiquetaCompleta: `Polivalente · ${pol.nombre}`,
    }));

  return [...dedicados, ...polivalentes];
};

/**
 * Evalúa si un servidor seleccionado como Suplencia cubre habitualmente las colas
 * y tipos de solicitud de los servidores afectados.
 * Según regla de negocio §1 (resolución final): la UI lista TODOS los servidores
 * y muestra una advertencia no bloqueante si no atiende habitualmente el servicio/colas.
 * @returns {{ compatible: boolean, motivo: string|null }}
 */
export const evaluarCompatibilidadSuplencia = (
  suplenteId,
  servicioAfectado,
  afectadosIds = [],
  servicios = [],
  servidoresPolivalentes = []
) => {
  if (!servicioAfectado) return { compatible: true, motivo: null };

  const todos = obtenerTodosLosServidoresSistema(
    servicios,
    servidoresPolivalentes
  );
  const suplente = todos.find((s) => s.id === suplenteId);
  if (!suplente) {
    return {
      compatible: false,
      motivo: 'El servidor de suplencia seleccionado ya no existe.',
    };
  }

  // Determinar colas y tipos de solicitud requeridos por los afectados
  const colasRequeridas = new Set();
  const solicitudesRequeridas = new Set();
  const dedicadosAfectado = obtenerServidoresDelServicio(servicioAfectado);
  const afectados = dedicadosAfectado.filter((d) =>
    afectadosIds.includes(d.id)
  );

  afectados.forEach((af) => {
    if (!af.esHeterogeneo) {
      servicioAfectado.colas.forEach((c) => colasRequeridas.add(c.id));
      if (servicioAfectado.tipos_solicitud_habilitado) {
        servicioAfectado.tipos_solicitud.forEach((s) =>
          solicitudesRequeridas.add(s.id)
        );
      }
    } else if (af.servidor) {
      const cIds = af.servidor.capacidad_colas_habilitada
        ? af.servidor.colas_asignadas_ids || []
        : servicioAfectado.colas.map((c) => c.id);
      cIds.forEach((id) => colasRequeridas.add(id));
      if (servicioAfectado.tipos_solicitud_habilitado) {
        (af.servidor.tipos_solicitud_habilitados_ids || []).forEach((id) =>
          solicitudesRequeridas.add(id)
        );
      }
    }
  });

  if (suplente.esPolivalente) {
    const asig = (suplente.polivalente?.asignaciones || []).find(
      (a) => a.servicio_id === servicioAfectado.id
    );
    if (!asig) {
      return {
        compatible: false,
        motivo: `${suplente.nombre} no tiene asignado "${servicioAfectado.nombre}". Heredará el tiempo de atención del afectado si atiende solicitudes ajenas.`,
      };
    }
    const colasPol =
      asig.colas_ids && asig.colas_ids.length > 0
        ? asig.colas_ids
        : servicioAfectado.colas.map((c) => c.id);
    const faltaCola = [...colasRequeridas].some((id) => !colasPol.includes(id));
    if (faltaCola) {
      return {
        compatible: false,
        motivo: `${suplente.nombre} no cubre todas las colas atendidas por los afectados en "${servicioAfectado.nombre}".`,
      };
    }
    return { compatible: true, motivo: null };
  }

  if (suplente.servicioId !== servicioAfectado.id) {
    return {
      compatible: false,
      motivo: `${suplente.nombre} pertenece a "${suplente.servicioNombre}" y no atiende habitualmente "${servicioAfectado.nombre}". Al suplir heredará el tiempo del afectado.`,
    };
  }

  if (suplente.esHeterogeneo && suplente.servidor) {
    const colasSup = suplente.servidor.capacidad_colas_habilitada
      ? suplente.servidor.colas_asignadas_ids || []
      : servicioAfectado.colas.map((c) => c.id);
    const faltaCola = [...colasRequeridas].some((id) => !colasSup.includes(id));
    const faltaSol =
      servicioAfectado.tipos_solicitud_habilitado &&
      [...solicitudesRequeridas].some(
        (id) => !(suplente.servidor.tipos_solicitud_habilitados_ids || []).includes(id)
      );
    if (faltaCola || faltaSol) {
      return {
        compatible: false,
        motivo: `${suplente.nombre} no cubre habitualmente todas las colas o solicitudes del servidor afectado. Heredará tiempos faltantes durante la suplencia.`,
      };
    }
  }

  return { compatible: true, motivo: null };
};

// ============================================================================
// Conversión de Unidades entre 'horas' y 'minutos' en todo el árbol de estado
// ============================================================================

const convertirInterrupcionUnidad = (interrupcion, desde, hacia) => ({
  ...interrupcion,
  primera_ocurrencia_dist: convertirDistribucionUnidad(
    interrupcion.primera_ocurrencia_dist,
    desde,
    hacia
  ),
  intervalo_dist: convertirDistribucionUnidad(
    interrupcion.intervalo_dist,
    desde,
    hacia
  ),
  duracion_dist: convertirDistribucionUnidad(
    interrupcion.duracion_dist,
    desde,
    hacia
  ),
  duracion_probabilidades: (interrupcion.duracion_probabilidades || []).map(
    (tramo) => ({
      ...tramo,
      dist: convertirDistribucionUnidad(tramo.dist, desde, hacia),
    })
  ),
});

/** Convierte todos los tiempos numéricos de un servicio entre 'horas' y 'minutos'. */
export const convertirServicioUnidad = (servicio, desde, hacia) => {
  if (!servicio || desde === hacia) return servicio;
  return {
    ...servicio,
    llegadas: convertirDistribucionUnidad(servicio.llegadas, desde, hacia),
    colas: (servicio.colas || []).map((c) => ({
      ...c,
      abandono_dist: convertirDistribucionUnidad(c.abandono_dist, desde, hacia),
      disconformidad_dist: convertirDistribucionUnidad(
        c.disconformidad_dist,
        desde,
        hacia
      ),
    })),
    servidores: {
      ...servicio.servidores,
      distribucion_atencion: convertirDistribucionUnidad(
        servicio.servidores?.distribucion_atencion,
        desde,
        hacia
      ),
      tiempos_por_solicitud: Object.fromEntries(
        Object.entries(servicio.servidores?.tiempos_por_solicitud || {}).map(
          ([k, dist]) => [k, convertirDistribucionUnidad(dist, desde, hacia)]
        )
      ),
      heterogeneos: (servicio.servidores?.heterogeneos || []).map((h) => {
        const tiemposConv = {};
        Object.entries(h.tiempos_por_solicitud || {}).forEach(([k, dist]) => {
          tiemposConv[k] = convertirDistribucionUnidad(dist, desde, hacia);
        });
        return {
          ...h,
          distribucion_atencion: convertirDistribucionUnidad(
            h.distribucion_atencion,
            desde,
            hacia
          ),
          tiempos_por_solicitud: tiemposConv,
        };
      }),
    },
    interrupciones: (servicio.interrupciones || []).map((intObj) =>
      convertirInterrupcionUnidad(intObj, desde, hacia)
    ),
  };
};

/** Convierte los tiempos de un servidor polivalente entre 'horas' y 'minutos'. */
export const convertirPolivalenteUnidad = (pol, desde, hacia) => {
  if (!pol || desde === hacia) return pol;
  return {
    ...pol,
    distribucion_traslado: convertirDistribucionUnidad(
      pol.distribucion_traslado,
      desde,
      hacia
    ),
    asignaciones: (pol.asignaciones || []).map((asig) => {
      const tiemposConv = {};
      Object.entries(asig.tiempos_por_solicitud || {}).forEach(([k, dist]) => {
        tiemposConv[k] = convertirDistribucionUnidad(dist, desde, hacia);
      });
      return {
        ...asig,
        distribucion_atencion: convertirDistribucionUnidad(
          asig.distribucion_atencion,
          desde,
          hacia
        ),
        tiempos_por_solicitud: tiemposConv,
      };
    }),
    interrupciones: (pol.interrupciones || []).map((i) =>
      convertirInterrupcionUnidad(i, desde, hacia)
    ),
  };
};

/** Convierte toda la configuración (servicios, polivalentes, interrupciones globales) de unidad. */
export const convertirConfigCompletaUnidad = (
  { simulacion, servicios = [], servidoresPolivalentes = [], interrupcionesGlobales = [] },
  haciaUnidad
) => {
  const desdeUnidad = simulacion?.unidad_tiempo || 'horas';
  if (desdeUnidad === haciaUnidad) {
    return {
      simulacion,
      servicios,
      servidoresPolivalentes,
      interrupcionesGlobales,
    };
  }
  return {
    simulacion: { ...simulacion, unidad_tiempo: haciaUnidad },
    servicios: servicios.map((s) =>
      convertirServicioUnidad(s, desdeUnidad, haciaUnidad)
    ),
    servidoresPolivalentes: servidoresPolivalentes.map((p) =>
      convertirPolivalenteUnidad(p, desdeUnidad, haciaUnidad)
    ),
    interrupcionesGlobales: interrupcionesGlobales.map((g) =>
      convertirInterrupcionUnidad(g, desdeUnidad, haciaUnidad)
    ),
  };
};

// ============================================================================
// Validación Completa (Errores bloqueantes + Advertencias no bloqueantes)
// ============================================================================

const validarListaInterrupcion = (interrupcion, prefijo, errores) => {
  const errPrim = validarDistribucion(interrupcion.primera_ocurrencia_dist);
  if (errPrim) {
    errores.push(`${prefijo} (1ª ocurrencia): ${errPrim}`);
  }
  if (interrupcion.modo_programacion === 'periodica') {
    const errInt = validarDistribucion(interrupcion.intervalo_dist);
    if (errInt) {
      errores.push(`${prefijo} (Intervalo): ${errInt}`);
    }
  }
  if (
    interrupcion.duracion_tipo === 'constante' ||
    interrupcion.duracion_tipo === 'aleatoria'
  ) {
    const errDur = validarDistribucion(interrupcion.duracion_dist);
    if (errDur) {
      errores.push(`${prefijo} (Duración): ${errDur}`);
    }
  } else if (interrupcion.duracion_tipo === 'probabilistica') {
    const tramos = interrupcion.duracion_probabilidades || [];
    if (tramos.length === 0) {
      errores.push(`${prefijo}: agrega al menos un tramo probabilístico.`);
    } else {
      let sumaProb = 0;
      tramos.forEach((tramo, idx) => {
        const p = Number(tramo.probabilidad);
        if (!Number.isFinite(p) || p <= 0) {
          errores.push(
            `${prefijo} (Tramo ${idx + 1}): la probabilidad debe ser > 0.`
          );
        }
        sumaProb += Number.isFinite(p) ? p : 0;
        const errT = validarDistribucion(tramo.dist);
        if (errT) {
          errores.push(`${prefijo} (Tramo ${idx + 1}): ${errT}`);
        }
      });
      if (Math.abs(sumaProb - 100) > TOLERANCIA_PCT) {
        errores.push(
          `${prefijo}: los tramos de duración deben sumar 100% (actual: ${redondearLimpio(sumaProb, 2)}%).`
        );
      }
    }
  }
};

/** Valida los parámetros globales de simulación. */
export const validarSimulacion = (simulacion = {}) => {
  const errores = [];
  const esPorTiempo = simulacion.tipo_simulacion === 'tiempo';
  const cantFilas = parseInt(simulacion.cantidad_de_filas, 10);
  const filasMostrar = parseInt(simulacion.filas_a_mostrar, 10);
  const filaDesde = parseInt(simulacion.fila_desde, 10);

  if (esPorTiempo) {
    const tiempoSim = Number(simulacion.tiempo_simulacion);
    const horaDesde = Number(simulacion.hora_desde ?? 0);
    if (!Number.isFinite(tiempoSim) || tiempoSim <= 0) {
      errores.push('El tiempo total a simular debe ser mayor a 0.');
    }
    if (!Number.isFinite(horaDesde) || horaDesde < 0) {
      errores.push('La hora inicial debe ser mayor o igual a 0.');
    }
  } else {
    if (Number.isNaN(cantFilas) || cantFilas <= 0) {
      errores.push('La cantidad de filas debe ser mayor a 0.');
    }
    if (Number.isNaN(filaDesde) || filaDesde < 0) {
      errores.push('La fila inicial debe ser mayor o igual a 0.');
    }
    if (
      !Number.isNaN(cantFilas) &&
      !Number.isNaN(filaDesde) &&
      filaDesde > cantFilas
    ) {
      errores.push(
        'La fila inicial no puede superar la cantidad total de filas.'
      );
    }
  }

  if (Number.isNaN(filasMostrar) || filasMostrar <= 0) {
    errores.push('La cantidad de filas a mostrar debe ser mayor a 0.');
  }

  const capRaw = simulacion.capacidad_global_sistema?.capacidad;
  if (
    simulacion.capacidad_global_sistema?.habilitada ||
    (capRaw !== '' && capRaw !== null && capRaw !== undefined)
  ) {
    const cap = parseInt(capRaw, 10);
    if (Number.isNaN(cap) || cap <= 0) {
      errores.push('La capacidad global del sistema debe ser un entero > 0.');
    }
  }
  return errores;
};

/**
 * Valida un servicio completo incluyendo colas, solicitudes, servidores,
 * interrupciones locales y derivaciones subsiguientes.
 */
export const validarServicio = (
  servicio,
  todosLosServicios = [],
  servidoresPolivalentes = []
) => {
  const errores = [];
  const advertencias = [];

  if (!servicio?.nombre || !servicio.nombre.trim()) {
    errores.push('El nombre del servicio es obligatorio.');
  } else {
    const keyActual = generarServicioKey(servicio.nombre);
    const duplicados = todosLosServicios.filter(
      (s) => s.id !== servicio.id && generarServicioKey(s.nombre) === keyActual
    );
    if (duplicados.length > 0) {
      errores.push(`Ya existe otro servicio llamado "${servicio.nombre}".`);
    }
  }

  const errLlegada = validarDistribucion(servicio.llegadas, {
    permitirNinguna: true,
  });
  if (errLlegada) {
    errores.push(`Llegadas: ${errLlegada}`);
  }

  const sinLlegadas = servicio.llegadas?.distribucion === 'ninguna';
  const colas = servicio.colas || [];
  if (colas.length === 0) {
    errores.push('El servicio debe tener al menos una cola.');
  } else {
    const nombresCola = new Set();
    let sumaPctColas = 0;

    colas.forEach((cola, idx) => {
      const nCola = (cola.nombre || '').trim().toLowerCase();
      if (!nCola) {
        errores.push(`Cola ${idx + 1}: el nombre es obligatorio.`);
      } else if (nombresCola.has(nCola)) {
        errores.push(`Hay colas con nombre duplicado ("${cola.nombre}").`);
      } else {
        nombresCola.add(nCola);
      }

      if (!sinLlegadas) {
        const pct = Number(cola.porcentaje_clientes);
        if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
          errores.push(
            `Cola "${cola.nombre}": porcentaje inválido (0 a 100%).`
          );
        }
        sumaPctColas += Number.isFinite(pct) ? pct : 0;
      }

      if (cola.capacidad_habilitada) {
        const cap = parseInt(cola.capacidad_maxima, 10);
        if (Number.isNaN(cap) || cap <= 0) {
          errores.push(
            `Cola "${cola.nombre}": la capacidad máxima debe ser > 0.`
          );
        }
      }
      if (cola.abandono_habilitado) {
        const errAb = validarDistribucion(cola.abandono_dist);
        if (errAb) errores.push(`Cola "${cola.nombre}" (Abandono): ${errAb}`);
      }
      if (cola.tiempo_disconformidad_habilitado) {
        const errDis = validarDistribucion(cola.disconformidad_dist);
        if (errDis) {
          errores.push(`Cola "${cola.nombre}" (Disconformidad): ${errDis}`);
        }
      }
    });

    if (!sinLlegadas && Math.abs(sumaPctColas - 100) > TOLERANCIA_PCT) {
      errores.push(
        `Los porcentajes de clientes entre colas deben sumar 100% (actual: ${redondearLimpio(sumaPctColas, 2)}%).`
      );
    }
  }

  // Tipos de solicitud
  if (servicio.tipos_solicitud_habilitado) {
    const sols = servicio.tipos_solicitud || [];
    if (sols.length === 0) {
      errores.push('Activa al menos un tipo de solicitud o deshabilita la opción.');
    } else {
      const nombresSol = new Set();
      let sumaPctSol = 0;
      sols.forEach((sol, idx) => {
        const nSol = (sol.nombre || '').trim().toLowerCase();
        if (!nSol) {
          errores.push(`Tipo de solicitud ${idx + 1}: el nombre es obligatorio.`);
        } else if (nombresSol.has(nSol)) {
          errores.push(`Tipo de solicitud duplicado ("${sol.nombre}").`);
        } else {
          nombresSol.add(nSol);
        }
        const pct = Number(sol.porcentaje);
        if (!Number.isFinite(pct) || pct <= 0) {
          errores.push(
            `Solicitud "${sol.nombre}": su porcentaje debe ser > 0%.`
          );
        }
        sumaPctSol += Number.isFinite(pct) ? pct : 0;
      });
      if (Math.abs(sumaPctSol - 100) > TOLERANCIA_PCT) {
        errores.push(
          `Los porcentajes de tipos de solicitud deben sumar 100% (actual: ${redondearLimpio(sumaPctSol, 2)}%).`
        );
      }
    }
  }

  // Servidores
  const srv = servicio.servidores || {};
  const polivalentesAsignadosCount = contarPolivalentesAsignadosAServicio(
    servicio.id,
    servidoresPolivalentes
  );
  if (srv.modo === 'homogeneo') {
    const cant = parseInt(srv.cantidad, 10);
    if (Number.isNaN(cant) || cant < 0) {
      errores.push('La cantidad de servidores debe ser mayor o igual a 0.');
    } else if (cant === 0 && polivalentesAsignadosCount === 0) {
      errores.push(
        'Un servicio sin servidores dedicados debe tener al menos un servidor polivalente asignado.'
      );
    }
    if (cant > 0) {
      if (
        srv.usar_tiempo_por_solicitud &&
        servicio.tipos_solicitud_habilitado &&
        (servicio.tipos_solicitud || []).length > 0
      ) {
        servicio.tipos_solicitud.forEach((sol) => {
          const distSol =
            srv.tiempos_por_solicitud?.[sol.id] || srv.distribucion_atencion;
          const errSol = validarDistribucion(distSol);
          if (errSol) {
            errores.push(`Atención (${sol.nombre}): ${errSol}`);
          }
        });
      } else {
        const errAt = validarDistribucion(srv.distribucion_atencion);
        if (errAt) errores.push(`Atención: ${errAt}`);
      }
    }
  } else {
    const hets = srv.heterogeneos || [];
    if (hets.length === 0 && polivalentesAsignadosCount === 0) {
      errores.push(
        'En modo heterogéneo debes definir al menos 1 servidor o asignar un servidor polivalente al servicio.'
      );
    }
    hets.forEach((h, idx) => {
      const etiqueta = h.nombre || `Servidor ${idx + 1}`;
      if (!h.nombre?.trim()) {
        errores.push(`Servidor heterogéneo ${idx + 1}: nombre obligatorio.`);
      }
      if (
        h.capacidad_colas_habilitada &&
        (!h.colas_asignadas_ids || h.colas_asignadas_ids.length === 0)
      ) {
        errores.push(`${etiqueta}: selecciona al menos una cola habilitada.`);
      }
      if (
        hets.length === 1 &&
        polivalentesAsignadosCount === 0 &&
        h.capacidad_colas_habilitada &&
        servicio.colas.some((c) => !(h.colas_asignadas_ids || []).includes(c.id))
      ) {
        errores.push(
          `${etiqueta}: al ser el único servidor del servicio, debe cubrir todas las colas.`
        );
      }
      if (
        servicio.tipos_solicitud_habilitado &&
        (!h.tipos_solicitud_habilitados_ids ||
          h.tipos_solicitud_habilitados_ids.length === 0)
      ) {
        errores.push(`${etiqueta}: selecciona al menos un tipo de solicitud.`);
      }
      if (
        hets.length === 1 &&
        polivalentesAsignadosCount === 0 &&
        servicio.tipos_solicitud_habilitado &&
        servicio.tipos_solicitud.some(
          (s) => !(h.tipos_solicitud_habilitados_ids || []).includes(s.id)
        )
      ) {
        errores.push(
          `${etiqueta}: al ser el único servidor del servicio, debe cubrir todos los tipos de solicitud.`
        );
      }
      if (h.usar_tiempo_por_solicitud && servicio.tipos_solicitud_habilitado) {
        (h.tipos_solicitud_habilitados_ids || []).forEach((solId) => {
          const distSol =
            h.tiempos_por_solicitud?.[solId] || h.distribucion_atencion;
          const errSol = validarDistribucion(distSol);
          if (errSol) {
            const nombreSol =
              servicio.tipos_solicitud.find((s) => s.id === solId)?.nombre ||
              'Solicitud';
            errores.push(`${etiqueta} (${nombreSol}): ${errSol}`);
          }
        });
      } else {
        const errAt = validarDistribucion(h.distribucion_atencion);
        if (errAt) errores.push(`${etiqueta} (Atención): ${errAt}`);
      }
    });
  }

  // Interrupciones locales
  (servicio.interrupciones || []).forEach((intObj, idx) => {
    const etiqueta = intObj.nombre || `Interrupción ${idx + 1}`;
    validarListaInterrupcion(intObj, etiqueta, errores);

    const afectados = intObj.servidores_afectados_ids || [];
    const contingencia = intObj.servidores_contingencia_ids || [];
    const suplencia = intObj.servidores_suplencia_ids || [];

    if (afectados.length === 0) {
      errores.push(`${etiqueta}: selecciona al menos un servidor afectado.`);
    }
    const interCont = contingencia.filter((id) => afectados.includes(id));
    const interSup = suplencia.filter(
      (id) => afectados.includes(id) || contingencia.includes(id)
    );
    if (interCont.length > 0 || interSup.length > 0) {
      errores.push(
        `${etiqueta}: Afectados, Contingencia y Suplencia deben ser mutuamente excluyentes.`
      );
    }

    suplencia.forEach((supId) => {
      const comp = evaluarCompatibilidadSuplencia(
        supId,
        servicio,
        afectados,
        todosLosServicios,
        servidoresPolivalentes
      );
      if (!comp.compatible && comp.motivo) {
        advertencias.push(`${etiqueta} (Suplencia): ${comp.motivo}`);
      }
    });
  });

  // Derivaciones subsiguientes
  const derivaciones = servicio.servicios_subsiguientes || [];
  let sumaDeriv = 0;
  derivaciones.forEach((der, idx) => {
    if (!der.servicio_destino_id) {
      errores.push(`Derivación ${idx + 1}: selecciona el servicio de destino.`);
    }
    const pct = Number(der.probabilidad);
    if (!Number.isFinite(pct) || pct <= 0 || pct > 100) {
      errores.push(
        `Derivación ${idx + 1}: la probabilidad debe estar entre 0 y 100%.`
      );
    }
    sumaDeriv += Number.isFinite(pct) ? pct : 0;

    const destino = todosLosServicios.find(
      (s) => s.id === der.servicio_destino_id
    );
    if (destino && destino.colas.length > 1) {
      if (der.modo_ruteo_colas === 'distribucion') {
        const sumaRuteo = destino.colas.reduce(
          (acc, c) => acc + (Number(der.distribucion_colas?.[c.id]) || 0),
          0
        );
        if (Math.abs(sumaRuteo - 100) > TOLERANCIA_PCT) {
          errores.push(
            `Derivación hacia "${destino.nombre}": los porcentajes por cola deben sumar 100%.`
          );
        }
      } else if (
        der.cola_destino_id &&
        !destino.colas.some((c) => c.id === der.cola_destino_id)
      ) {
        errores.push(
          `Derivación hacia "${destino.nombre}": la cola destino ya no existe.`
        );
      }
    }
  });
  if (sumaDeriv > 100 + TOLERANCIA_PCT) {
    errores.push(
      `Las derivaciones subsiguientes superan el 100% (actual: ${redondearLimpio(sumaDeriv, 2)}%).`
    );
  }

  return { errores, advertencias };
};

/** Valida un servidor polivalente. */
export const validarPolivalente = (
  polivalente,
  servicios = [],
  todosLosPolivalentes = [polivalente]
) => {
  const errores = [];
  const etiqueta = polivalente.nombre || 'Servidor Polivalente';
  if (!polivalente.nombre?.trim()) {
    errores.push(`${etiqueta}: el nombre es obligatorio.`);
  }
  if (polivalente.tiempo_traslado_habilitado) {
    const errTr = validarDistribucion(polivalente.distribucion_traslado);
    if (errTr) errores.push(`${etiqueta} (Traslado): ${errTr}`);
  }
  const asignaciones = polivalente.asignaciones || [];
  if (polivalente.activo && asignaciones.length === 0) {
    errores.push(`${etiqueta}: asigna al menos un servicio o desactívalo.`);
  }
  asignaciones.forEach((asig, idx) => {
    const srvDestino = servicios.find((s) => s.id === asig.servicio_id);
    if (!srvDestino) {
      errores.push(
        `${etiqueta} (Asignación ${idx + 1}): el servicio asignado no existe.`
      );
      return;
    }
    const cantDedicados = contarServidoresDedicados(srvDestino);
    const totalAsigPol = (todosLosPolivalentes || []).reduce(
      (acc, p) =>
        p.activo === false
          ? acc
          : acc +
            (p.asignaciones || []).filter((a) => a.servicio_id === srvDestino.id)
              .length,
      0
    );
    const esUnicoServidor = cantDedicados === 0 && totalAsigPol <= 1;

    if (
      srvDestino.colas.length > 1 &&
      (!asig.colas_ids || asig.colas_ids.length === 0)
    ) {
      errores.push(
        `${etiqueta} → ${srvDestino.nombre}: selecciona al menos una cola.`
      );
    } else if (
      esUnicoServidor &&
      srvDestino.colas.length > 1 &&
      srvDestino.colas.some((c) => !(asig.colas_ids || []).includes(c.id))
    ) {
      errores.push(
        `${etiqueta} → ${srvDestino.nombre}: al ser el único servidor del servicio, debe cubrir todas las colas.`
      );
    }
    if (
      srvDestino.tipos_solicitud_habilitado &&
      srvDestino.tipos_solicitud.length > 0 &&
      (!asig.tipos_solicitud_ids || asig.tipos_solicitud_ids.length === 0)
    ) {
      errores.push(
        `${etiqueta} → ${srvDestino.nombre}: selecciona al menos un tipo de solicitud.`
      );
    } else if (
      esUnicoServidor &&
      srvDestino.tipos_solicitud_habilitado &&
      srvDestino.tipos_solicitud.length > 0 &&
      srvDestino.tipos_solicitud.some(
        (s) => !(asig.tipos_solicitud_ids || []).includes(s.id)
      )
    ) {
      errores.push(
        `${etiqueta} → ${srvDestino.nombre}: al ser el único servidor del servicio, debe cubrir todos los tipos de solicitud.`
      );
    }
    if (
      asig.usar_tiempo_por_solicitud &&
      srvDestino.tipos_solicitud_habilitado
    ) {
      const solIds = asig.tipos_solicitud_ids || [];
      solIds.forEach((solId) => {
        const dist =
          asig.tiempos_por_solicitud?.[solId] || asig.distribucion_atencion;
        const err = validarDistribucion(dist);
        if (err) {
          errores.push(`${etiqueta} → ${srvDestino.nombre}: ${err}`);
        }
      });
    } else {
      const errAt = validarDistribucion(asig.distribucion_atencion);
      if (errAt) {
        errores.push(`${etiqueta} → ${srvDestino.nombre} (Atención): ${errAt}`);
      }
    }
  });
  (polivalente.interrupciones || []).forEach((i, idx) => {
    validarListaInterrupcion(
      i,
      `${etiqueta} - ${i.nombre || `Interrupción ${idx + 1}`}`,
      errores
    );
  });
  return errores;
};

/**
 * Validación integral de toda la configuración de la simulación.
 * Incluye detección de servicios huérfanos mediante grafo dirigido (advertencia no bloqueante).
 */
export const validarConfiguracionCompleta = (
  simulacion,
  servicios = [],
  servidoresPolivalentes = [],
  interrupcionesGlobales = []
) => {
  const erroresSimulacion = validarSimulacion(simulacion);
  const erroresPorServicio = {};
  const advertenciasPorServicio = {};
  const erroresGlobales = [...erroresSimulacion];
  const advertencias = [];

  if (!Array.isArray(servicios) || servicios.length === 0) {
    erroresGlobales.push('Debes configurar al menos un servicio antes de simular.');
  }

  servicios.forEach((srv) => {
    const res = validarServicio(srv, servicios, servidoresPolivalentes);
    if (res.errores.length > 0) {
      erroresPorServicio[srv.id] = res.errores;
    }
    if (res.advertencias.length > 0) {
      advertenciasPorServicio[srv.id] = res.advertencias;
      advertencias.push(...res.advertencias);
    }
  });

  // Alcanzabilidad para servicios sin llegadas directas (regla §5: advertencia no bloqueante)
  const alcanzables = new Set();
  const colaBfs = servicios
    .filter((s) => s.llegadas?.distribucion !== 'ninguna')
    .map((s) => s.id);
  colaBfs.forEach((id) => alcanzables.add(id));
  while (colaBfs.length > 0) {
    const actualId = colaBfs.shift();
    const srvActual = servicios.find((s) => s.id === actualId);
    if (!srvActual) continue;
    (srvActual.servicios_subsiguientes || []).forEach((der) => {
      if (
        der.servicio_destino_id &&
        Number(der.probabilidad) > 0 &&
        !alcanzables.has(der.servicio_destino_id)
      ) {
        alcanzables.add(der.servicio_destino_id);
        colaBfs.push(der.servicio_destino_id);
      }
    });
  }
  servicios.forEach((srv) => {
    if (!alcanzables.has(srv.id)) {
      const msg = `"${srv.nombre}" no tiene llegadas directas ni recibe derivaciones desde servicios con llegadas.`;
      advertencias.push(msg);
      advertenciasPorServicio[srv.id] = [
        ...(advertenciasPorServicio[srv.id] || []),
        msg,
      ];
    }
  });

  (servidoresPolivalentes || []).forEach((pol) => {
    const errsPol = validarPolivalente(pol, servicios, servidoresPolivalentes);
    erroresGlobales.push(...errsPol);
  });

  (interrupcionesGlobales || []).forEach((intG, idx) => {
    const errsG = [];
    validarListaInterrupcion(
      intG,
      intG.nombre || `Interrupción global ${idx + 1}`,
      errsG
    );
    if (
      intG.alcance === 'seleccion' &&
      (!intG.servicios_ids || intG.servicios_ids.length === 0) &&
      !intG.afecta_polivalentes
    ) {
      errsG.push(
        `${intG.nombre || 'Interrupción global'}: selecciona al menos un servicio o polivalente.`
      );
    }
    erroresGlobales.push(...errsG);
  });

  const valido =
    erroresGlobales.length === 0 &&
    Object.keys(erroresPorServicio).length === 0;

  return {
    valido,
    erroresGlobales,
    erroresPorServicio,
    advertencias,
    advertenciasPorServicio,
  };
};

// ============================================================================
// Serialización para el Motor (siempre normalizado a HORAS)
// ============================================================================

/**
 * Calcula un resumen rápido de la carga del sistema (para GlobalParamsRail).
 */
export const calcularResumenSistema = (
  simulacion = {},
  servicios = [],
  servidoresPolivalentes = []
) => {
  const serviciosActivos = servicios.filter(
    (s) => s.llegadas?.distribucion !== 'ninguna'
  );
  let llegadaTotal = 0;
  let totalServidoresDedicados = 0;

  servicios.forEach((s) => {
    if (s.llegadas?.distribucion !== 'ninguna') {
      const media = calcularMediaDistribucion(s.llegadas);
      if (Number.isFinite(media) && media > 0) {
        llegadaTotal += 1 / media;
      }
    }
    if (s.servidores?.modo === 'heterogeneo') {
      totalServidoresDedicados += (s.servidores.heterogeneos || []).length;
    } else {
      totalServidoresDedicados += Math.max(
        0,
        parseInt(s.servidores?.cantidad, 10) || 0
      );
    }
  });

  const totalPolivalentes = (servidoresPolivalentes || []).filter(
    (p) => p.activo !== false
  ).length;

  return {
    unidadTiempo: simulacion.unidad_tiempo || 'horas',
    serviciosActivos: serviciosActivos.length,
    totalServicios: servicios.length,
    totalServidores: totalServidoresDedicados,
    totalPolivalentes,
    llegadaTotal: redondearLimpio(llegadaTotal, 2),
    capacidadGlobalHabilitada: Boolean(
      simulacion.capacidad_global_sistema?.habilitada
    ),
    capacidadGlobal: simulacion.capacidad_global_sistema?.capacidad || 0,
  };
};

/**
 * Serializa toda la configuración para el motor de simulación discreto,
 * convirtiendo todos los parámetros temporales internamente a 'horas'.
 */
export const serializarConfigParaSimulacion = (
  simulacion,
  servicios = [],
  servidoresPolivalentes = [],
  interrupcionesGlobales = []
) => {
  const simNorm = normalizarSimulacionEstado(simulacion);
  const convertida = convertirConfigCompletaUnidad(
    {
      simulacion: simNorm,
      servicios: servicios.map((s) =>
        normalizarServicioEstado(s, simNorm.unidad_tiempo)
      ),
      servidoresPolivalentes: (servidoresPolivalentes || []).map((p, idx) =>
        normalizarPolivalenteEstado(p, idx, simNorm.unidad_tiempo)
      ),
      interrupcionesGlobales: (interrupcionesGlobales || []).map((g) =>
        normalizarInterrupcionGlobalEstado(g, simNorm.unidad_tiempo)
      ),
    },
    'horas'
  );

  // Resolver cola_destino_id por defecto en derivaciones hacia servicios de múltiples colas
  const serviciosListos = convertida.servicios.map((srv) => ({
    ...srv,
    servidores: {
      ...srv.servidores,
      cantidad: Math.max(
        0,
        Number.isFinite(parseInt(srv.servidores.cantidad, 10))
          ? parseInt(srv.servidores.cantidad, 10)
          : 0
      ),
    },
    colas: srv.colas.map((c) => ({
      ...c,
      porcentaje_clientes: Number(c.porcentaje_clientes) || 0,
      capacidad_maxima: c.capacidad_habilitada
        ? Math.max(1, parseInt(c.capacidad_maxima, 10) || 1)
        : Infinity,
      prioridad: Number(c.prioridad) || 1,
    })),
    servicios_subsiguientes: (srv.servicios_subsiguientes || []).map((d) => ({
      ...d,
      probabilidad: Number(d.probabilidad) || 0,
    })),
  }));

  const capRaw = simNorm.capacidad_global_sistema?.capacidad;
  const tieneCap =
    simNorm.capacidad_global_sistema?.habilitada &&
    capRaw !== '' &&
    capRaw !== null &&
    capRaw !== undefined;

  const polivalentesListos = convertida.servidoresPolivalentes
    .filter((p) => p.activo !== false)
    .map((pol) => ({
      ...pol,
      asignaciones: (pol.asignaciones || []).map((asig) => {
        const srvDestino = serviciosListos.find(
          (s) => s.id === asig.servicio_id
        );
        const colasIds =
          asig.colas_ids?.length > 0
            ? asig.colas_ids
            : srvDestino && srvDestino.colas.length === 1
              ? [srvDestino.colas[0].id]
              : [];
        return {
          ...asig,
          colas_ids: colasIds,
        };
      }),
    }));

  return {
    simulacion: {
      ...simNorm,
      cantidad_de_filas: parseInt(simNorm.cantidad_de_filas, 10) || 10000,
      filas_a_mostrar: parseInt(simNorm.filas_a_mostrar, 10) || 300,
      fila_desde: Math.max(0, parseInt(simNorm.fila_desde, 10) || 1),
      tiempo_simulacion: Number(simNorm.tiempo_simulacion) || 12,
      hora_desde: Math.max(0, Number(simNorm.hora_desde) || 0),
      tipo_simulacion:
        simNorm.tipo_simulacion === 'tiempo' ? 'tiempo' : 'filas',
      unidad_tiempo_ui: simNorm.unidad_tiempo,
      unidad_tiempo: 'horas',
      capacidad_global_sistema: tieneCap
        ? Math.max(1, parseInt(capRaw, 10) || 1)
        : Infinity,
    },
    servicios: serviciosListos,
    servidores_polivalentes: polivalentesListos,
    interrupciones_globales: convertida.interrupcionesGlobales,
  };
};

// Re-export útil para conversión puntual desde hooks/componentes
export { convertirValorTiempo };
