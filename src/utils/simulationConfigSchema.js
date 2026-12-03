/**
 * Normalización, validación y serialización de la configuración de simulación
 * entre el estado de la interfaz y el motor `gestorSimulacion`.
 */

import { configInicial, obtenerClaveServicio } from '../services/config.js';

/** Crea la configuración especial inicial para cualquier servicio. */
export const crearConfigEspecialPorDefecto = () => ({
  ausencia: false,
  servidores_periodicos: [
    {
      id: 1,
      duracion_de_ausencia: 12 / 60,
      intervalo_de_ausencia: 1,
    },
  ],
  prioridad: false,
  tipo_prioridad: 'no_preemptiva',
  porcentaje_prioridad: 20,
  subsiguiente: false,
  servicios_subsiguientes: [
    {
      id: 1,
      servicio: '',
      porcentaje: 20,
    },
  ],
});

/**
 * Normaliza un objeto de servicio (inicial o personalizado) al formato uniforme de la UI.
 * @param {object} servicio - Configuración parcial o completa del servicio.
 * @returns {object} Servicio normalizado con todas las secciones inicializadas.
 */
export const normalizarServicioEstado = (servicio) => {
  const baseEspecial = crearConfigEspecialPorDefecto();
  const actualEspecial = servicio.configuracion_especial || {};

  return {
    key: servicio.key,
    nombre: servicio.nombre,
    es_inicial: Boolean(servicio.es_inicial),
    servicio_base: servicio.servicio_base || null,
    tasa_de_atencion: servicio.tasa_de_atencion ?? '',
    tasa_de_llegada: servicio.tasa_de_llegada ?? '',
    cantidad_de_servidores: servicio.cantidad_de_servidores ?? '',
    configuracion_especial: {
      ausencia: Boolean(actualEspecial.ausencia),
      servidores_periodicos: actualEspecial.servidores_periodicos?.length
        ? actualEspecial.servidores_periodicos.map((s, idx) => ({
            id: s.id ?? idx + 1,
            duracion_de_ausencia: Number(s.duracion_de_ausencia ?? 12 / 60),
            intervalo_de_ausencia: Number(s.intervalo_de_ausencia ?? 1),
          }))
        : baseEspecial.servidores_periodicos,
      prioridad: Boolean(actualEspecial.prioridad),
      tipo_prioridad: actualEspecial.tipo_prioridad || 'no_preemptiva',
      porcentaje_prioridad: actualEspecial.porcentaje_prioridad ?? 20,
      subsiguiente: Boolean(actualEspecial.subsiguiente),
      servicios_subsiguientes: actualEspecial.servicios_subsiguientes?.length
        ? actualEspecial.servicios_subsiguientes.map((s, idx) => ({
            id: s.id ?? idx + 1,
            servicio: s.servicio || '',
            porcentaje: s.porcentaje ?? 20,
          }))
        : baseEspecial.servicios_subsiguientes,
    },
  };
};

/** Genera la lista inicial de servicios estándar normalizados. */
export const crearServiciosInicialesEstado = () =>
  Object.values(configInicial).map((servicio) =>
    normalizarServicioEstado(servicio)
  );

/**
 * Valida los parámetros globales de la simulación.
 * @param {object} simulacion - Estado de parámetros globales.
 * @returns {object} Mapa de errores por campo.
 */
export const validarSimulacion = (simulacion) => {
  const errores = {};

  if (simulacion.tipo_simulacion === 'filas') {
    if (
      !Number.isFinite(simulacion.cantidad_de_filas) ||
      simulacion.cantidad_de_filas < 1
    ) {
      errores.cantidad_de_filas = 'Debe simular al menos 1 fila.';
    }
  } else if (
    !Number.isFinite(simulacion.tiempo_simulacion) ||
    simulacion.tiempo_simulacion < 0.1
  ) {
    errores.tiempo_simulacion = 'El tiempo mínimo es 00 : 06 : 00 (0.1 h).';
  }

  if (
    !Number.isFinite(simulacion.filas_a_mostrar) ||
    simulacion.filas_a_mostrar < 1
  ) {
    errores.filas_a_mostrar = 'Debe mostrar al menos 1 fila.';
  }

  if (!Number.isFinite(simulacion.fila_desde) || simulacion.fila_desde < 1) {
    errores.fila_desde = 'Debe ser mayor o igual a 1.';
  }

  return errores;
};

/**
 * Valida un servicio individual junto con sus módulos especiales habilitados.
 * @param {object} servicio - Servicio a validar.
 * @param {object[]} todosLosServicios - Catálogo actual de servicios (para unicidad).
 * @param {object} [opciones]
 * @param {boolean} [opciones.validarNombreUnico=false] - Si debe exigir nombre único.
 * @returns {object} Objeto con errores por campo/sección (vacío si es válido).
 */
export const validarServicio = (
  servicio,
  todosLosServicios = [],
  { validarNombreUnico = false } = {}
) => {
  const errores = {};
  const tasaAtencion = Number(servicio.tasa_de_atencion);
  const tasaLlegada = Number(servicio.tasa_de_llegada);
  const cantServidores = Number(servicio.cantidad_de_servidores);

  if (validarNombreUnico) {
    const nombreLimpio = (servicio.nombre || '').trim();
    if (!nombreLimpio) {
      errores.nombre = 'El nombre es requerido.';
    } else {
      const claveNueva = obtenerClaveServicio(nombreLimpio);
      const existe = todosLosServicios.some(
        (s) =>
          s.nombre.toLowerCase().trim() === nombreLimpio.toLowerCase() ||
          s.key === claveNueva
      );
      if (existe) {
        errores.nombre = 'Ya existe un servicio con este nombre.';
      }
    }
  }

  if (
    servicio.tasa_de_atencion === '' ||
    !Number.isFinite(tasaAtencion) ||
    tasaAtencion <= 0
  ) {
    errores.tasa_de_atencion = 'Debe ser mayor a 0.';
  }

  if (
    servicio.tasa_de_llegada === '' ||
    !Number.isFinite(tasaLlegada) ||
    tasaLlegada < 0
  ) {
    errores.tasa_de_llegada = 'Debe ser mayor o igual a 0.';
  }

  if (
    servicio.cantidad_de_servidores === '' ||
    !Number.isInteger(cantServidores) ||
    cantServidores < 1
  ) {
    errores.cantidad_de_servidores = 'Debe ser un entero mayor o igual a 1.';
  }

  const esp = servicio.configuracion_especial || {};

  if (esp.ausencia) {
    const erroresPeriodicos = {};
    esp.servidores_periodicos.forEach((sp) => {
      const errSp = {};
      if (
        !Number.isFinite(sp.duracion_de_ausencia) ||
        sp.duracion_de_ausencia <= 0
      ) {
        errSp.duracion_de_ausencia = 'Debe ser mayor a 0.';
      }
      if (
        !Number.isFinite(sp.intervalo_de_ausencia) ||
        sp.intervalo_de_ausencia <= 0
      ) {
        errSp.intervalo_de_ausencia = 'Debe ser mayor a 0.';
      }
      if (
        Number.isFinite(sp.duracion_de_ausencia) &&
        Number.isFinite(sp.intervalo_de_ausencia) &&
        sp.duracion_de_ausencia >= sp.intervalo_de_ausencia
      ) {
        errSp.duracion_de_ausencia = 'Debe ser menor al intervalo.';
      }
      if (Object.keys(errSp).length > 0) {
        erroresPeriodicos[sp.id] = errSp;
      }
    });

    if (Object.keys(erroresPeriodicos).length > 0) {
      errores.servidores_periodicos = erroresPeriodicos;
    }
  }

  if (esp.prioridad) {
    const pct = Number(esp.porcentaje_prioridad);
    if (!Number.isFinite(pct) || pct < 1 || pct > 99) {
      errores.porcentaje_prioridad = 'Debe estar entre 1% y 99%.';
    }
  }

  if (esp.subsiguiente) {
    const erroresSubs = {};
    const items = esp.servicios_subsiguientes || [];
    const seleccionados = items.filter((s) => s.servicio).map((s) => s.servicio);
    const totalPorcentaje = items.reduce(
      (acc, s) => acc + (Number(s.porcentaje) || 0),
      0
    );

    const hayDuplicados =
      seleccionados.length !== new Set(seleccionados).size;

    const erroresItems = {};
    items.forEach((item) => {
      const errItem = {};
      if (!item.servicio) {
        errItem.servicio = 'Selecciona un servicio de destino.';
      } else if (
        seleccionados.filter((k) => k === item.servicio).length > 1
      ) {
        errItem.servicio = 'Servicio duplicado.';
      }

      const pct = Number(item.porcentaje);
      if (!Number.isFinite(pct) || pct <= 0 || pct > 100) {
        errItem.porcentaje = 'Ingresa un porcentaje entre 0.1 y 100.';
      }

      if (Object.keys(errItem).length > 0) {
        erroresItems[item.id] = errItem;
      }
    });

    if (totalPorcentaje > 100) {
      erroresSubs.excedePorcentaje = `Total asignado: ${totalPorcentaje.toFixed(
        1
      ).replace(/\.0$/, '')}% (máximo 100%).`;
    }
    if (hayDuplicados) {
      erroresSubs.hayDuplicados =
        'No se puede seleccionar el mismo servicio dos veces.';
    }
    if (Object.keys(erroresItems).length > 0) {
      erroresSubs.items = erroresItems;
    }

    if (Object.keys(erroresSubs).length > 0) {
      errores.servicios_subsiguientes = erroresSubs;
    }
  }

  return errores;
};

/**
 * Valida la configuración completa antes de ejecutar la simulación.
 */
export const validarConfiguracionCompleta = (simulacion, servicios) => {
  const erroresSimulacion = validarSimulacion(simulacion);
  const erroresServicios = {};

  servicios.forEach((servicio) => {
    const err = validarServicio(servicio, servicios);
    if (Object.keys(err).length > 0) {
      erroresServicios[servicio.key] = err;
    }
  });

  const esValido =
    Object.keys(erroresSimulacion).length === 0 &&
    Object.keys(erroresServicios).length === 0;

  return { esValido, erroresSimulacion, erroresServicios };
};

/**
 * Convierte el estado normalizado de la UI al objeto esperado por `gestorSimulacion`.
 */
export const serializarConfigParaSimulacion = (simulacion, servicios) => {
  const serviciosMap = {};
  const serviciosPersonalizados = [];

  servicios.forEach((servicio) => {
    const esp = servicio.configuracion_especial;
    const configEspecial = {};

    if (esp.prioridad) {
      configEspecial.prioridad = true;
      configEspecial.porcentaje_prioridad = Number(esp.porcentaje_prioridad);
      configEspecial.tipo_prioridad = esp.tipo_prioridad;
    }

    if (esp.ausencia) {
      configEspecial.ausencia = true;
      configEspecial.servidores_periodicos = esp.servidores_periodicos.map(
        (sp) => ({
          id: sp.id,
          duracion_de_ausencia: Number(sp.duracion_de_ausencia),
          intervalo_de_ausencia: Number(sp.intervalo_de_ausencia),
        })
      );
    }

    if (esp.subsiguiente) {
      configEspecial.subsiguiente = true;
      configEspecial.servicios_subsiguientes = esp.servicios_subsiguientes.map(
        (sub) => ({
          id: sub.id,
          servicio: sub.servicio,
          porcentaje: Number(sub.porcentaje),
        })
      );
    }

    const servicioSerializado = {
      es_inicial: servicio.es_inicial,
      servicio_base: servicio.servicio_base || null,
      key: servicio.key,
      nombre: servicio.nombre,
      tasa_de_atencion: Number(servicio.tasa_de_atencion),
      tasa_de_llegada: Number(servicio.tasa_de_llegada),
      cantidad_de_servidores: Number(servicio.cantidad_de_servidores),
      configuracion_especial: configEspecial,
    };

    serviciosMap[servicio.key] = servicioSerializado;
    if (!servicio.es_inicial) {
      serviciosPersonalizados.push(servicioSerializado);
    }
  });

  return {
    simulacion: {
      tipo_simulacion: simulacion.tipo_simulacion,
      cantidad_de_filas: Number(simulacion.cantidad_de_filas),
      tiempo_simulacion: Number(simulacion.tiempo_simulacion),
      filas_a_mostrar: Number(simulacion.filas_a_mostrar),
      fila_desde: Number(simulacion.fila_desde),
    },
    servicios: serviciosMap,
    servicios_personalizados: serviciosPersonalizados,
  };
};
