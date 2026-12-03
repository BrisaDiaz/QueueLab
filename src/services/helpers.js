/**
 * Funciones auxiliares para manipulación de filas del vector de estado,
 * búsqueda en agenda de eventos/colas, generación dinámica de plantillas
 * y cálculo de métricas finales.
 */

// ==================== LIMPIEZA DE FILAS Y CÁLCULOS BÁSICOS ====================

/**
 * Limpia los campos transitorios (aleatorios, duraciones y eventos ya ocurridos)
 * al preparar una nueva fila del vector de estado.
 * @param {object} fila - Fila actual del vector de estado (se muta y retorna).
 * @param {number} horaActual - Reloj de simulación del evento actual.
 * @param {string[]} listaServicios - Claves de todos los servicios activos.
 * @returns {object} La misma fila con los campos transitorios reseteados.
 */
export const setNullsFila = (fila, horaActual, listaServicios) => {
  listaServicios.forEach((servicio) => {
    const datosServicio = fila[servicio];
    if (!datosServicio) return;

    if (datosServicio.llegada_de_cliente) {
      datosServicio.llegada_de_cliente.rnd = null;
      datosServicio.llegada_de_cliente.tiempo_entre_llegada = null;
      // Solo se conserva la próxima hora de llegada si todavía está en el futuro
      if (datosServicio.llegada_de_cliente.hora_de_llegada <= horaActual) {
        datosServicio.llegada_de_cliente.hora_de_llegada = null;
      }
    }

    if (datosServicio.fin_de_atencion) {
      datosServicio.fin_de_atencion.rnd = null;
      datosServicio.fin_de_atencion.tiempo_de_atencion = null;

      Object.keys(datosServicio.fin_de_atencion).forEach((key) => {
        if (
          key.startsWith('hora_de_fin_de_atencion_servidor_') &&
          datosServicio.fin_de_atencion[key] <= horaActual
        ) {
          datosServicio.fin_de_atencion[key] = null;
        }
      });
    }

    if (datosServicio.servicio_subsiguiente) {
      datosServicio.servicio_subsiguiente.rnd = null;
      datosServicio.servicio_subsiguiente.servicio = null;
    }

    if (datosServicio.prioridad) {
      datosServicio.prioridad.rnd = null;
      datosServicio.prioridad.tipo_prioridad = null;
    }
  });

  return fila;
};

/**
 * Calcula la variación porcentual de un valor respecto a un valor base.
 * @param {number} currentValue - Valor del servicio personalizado.
 * @param {number} baseValue - Valor del servicio de referencia.
 * @returns {number|null} Diferencia porcentual o `null` si el base es 0 y el actual no.
 */
export const calcularDiferenciaPorcentual = (currentValue, baseValue) => {
  if (baseValue === 0) {
    return currentValue === 0 ? 0 : null;
  }
  return ((currentValue - baseValue) / baseValue) * 100;
};

/**
 * Calcula un promedio evitando la división por cero.
 * @param {number} acumulado - Suma acumulada.
 * @param {number} contador - Cantidad de elementos.
 * @returns {number} Promedio calculado o 0 si el contador es menor o igual a 0.
 */
export const calcularPromedio = (acumulado, contador) => {
  return contador > 0 ? acumulado / contador : 0;
};

// ==================== CÁLCULO DE MÉTRICAS FINALES ====================

/**
 * Calcula el porcentaje de ocupación de los servidores de un servicio,
 * acotándolo al 100% ante posibles imprecisiones numéricas.
 * @param {string} servicio - Clave del servicio.
 * @param {object} datosServicio - Estado final del servicio en la última fila.
 * @param {object} config - Configuración de la simulación.
 * @param {number} tiempoTotal - Duración total simulada.
 * @returns {number} Porcentaje de ocupación en [0, 100].
 */
const calcularPorcentajeOcupacion = (
  servicio,
  datosServicio,
  config,
  tiempoTotal
) => {
  const cantServidores = config.servicios[servicio].cantidad_de_servidores;
  const tiempoMaximoTeorico = cantServidores * tiempoTotal;
  let tiemposOcupacionAcum =
    datosServicio.servidores?.tiempos_de_ocupacion_acumulados || 0;

  if (tiemposOcupacionAcum > tiempoMaximoTeorico) {
    console.warn(
      `⚠️ Ocupación > 100% en ${servicio}: ${tiemposOcupacionAcum.toFixed(
        2
      )} > ${tiempoMaximoTeorico.toFixed(2)}`
    );
    tiemposOcupacionAcum = tiempoMaximoTeorico;
  }

  return tiempoMaximoTeorico > 0
    ? (tiemposOcupacionAcum / tiempoMaximoTeorico) * 100
    : 0;
};

/**
 * Construye el resumen de métricas para una cola individual.
 * @param {object} datosCola - Estado de la cola en la última fila.
 * @param {number} clientesAtendidos - Total de clientes atendidos desde esa cola.
 * @returns {object} Métricas consolidadas de la cola.
 */
const construirMetricasCola = (datosCola, clientesAtendidos) => ({
  longitud_maxima: datosCola.longitud_maxima || 0,
  tiempo_promedio_de_espera: calcularPromedio(
    datosCola.tiempos_de_espera_acumulados || 0,
    clientesAtendidos
  ),
  clientes_no_atendidos: datosCola.clientes_en_cola || 0,
  clientes_atendidos: clientesAtendidos,
});

/**
 * Actualiza un registro de valor máximo si el nuevo valor supera al actual.
 * @param {object} valoresMaximos - Objeto acumulador de máximos globales.
 * @param {string} campo - Nombre del indicador máximo a evaluar.
 * @param {number} valor - Valor obtenido para el servicio.
 * @param {string} servicio - Clave del servicio evaluado.
 */
const actualizarValorMaximo = (valoresMaximos, campo, valor, servicio) => {
  if (valor > valoresMaximos[campo].valor) {
    valoresMaximos[campo] = { valor, servicio };
  }
};

/**
 * Registra una cola en las métricas del servicio y actualiza el máximo global de cola.
 * @param {object} metricasServicio - Objeto de métricas del servicio.
 * @param {object} valoresMaximos - Objeto acumulador de máximos globales.
 * @param {string} servicio - Clave del servicio.
 * @param {string} nombreCola - Clave destino en `colas` (`principal`, `con_prioridad`, `sin_prioridad`).
 * @param {object} datosCola - Datos de la cola en la última fila.
 * @param {number} clientesAtendidos - Clientes atendidos correspondientes a la cola.
 */
const registrarColaEnMetricas = (
  metricasServicio,
  valoresMaximos,
  servicio,
  nombreCola,
  datosCola,
  clientesAtendidos
) => {
  const resumenCola = construirMetricasCola(datosCola, clientesAtendidos);
  metricasServicio.colas[nombreCola] = resumenCola;
  actualizarValorMaximo(
    valoresMaximos,
    'maxima_cola',
    resumenCola.longitud_maxima,
    servicio
  );
};

/**
 * Calcula las diferencias porcentuales entre dos conjuntos de métricas de cola.
 * @param {object} colaActual - Métricas de cola del servicio evaluado.
 * @param {object} colaBase - Métricas de cola del servicio de referencia.
 * @returns {object} Diferencias porcentuales campo por campo.
 */
const compararMetricasCola = (colaActual, colaBase) => ({
  longitud_maxima: calcularDiferenciaPorcentual(
    colaActual.longitud_maxima,
    colaBase.longitud_maxima
  ),
  tiempo_promedio_de_espera: calcularDiferenciaPorcentual(
    colaActual.tiempo_promedio_de_espera,
    colaBase.tiempo_promedio_de_espera
  ),
  clientes_no_atendidos: calcularDiferenciaPorcentual(
    colaActual.clientes_no_atendidos,
    colaBase.clientes_no_atendidos
  ),
  clientes_atendidos: calcularDiferenciaPorcentual(
    colaActual.clientes_atendidos,
    colaBase.clientes_atendidos
  ),
});

/**
 * Genera el análisis comparativo de un servicio personalizado respecto a su servicio base.
 * @param {string} servicio - Clave del servicio personalizado.
 * @param {object} metricas - Objeto global de métricas ya poblado por servicio.
 * @param {object} config - Configuración de la simulación.
 * @returns {object|null} Comparativa porcentual o `null` si no tiene servicio base válido.
 */
const construirAnalisisComparativo = (servicio, metricas, config) => {
  const data = metricas.servicios[servicio];
  if (!data) return null;

  const servicioBase = config?.servicios_personalizados?.find(
    (s) => s.key === servicio
  )?.servicio_base;
  const dataBase = servicioBase ? metricas.servicios[servicioBase] : null;
  if (!dataBase) return null;

  const comparativo = {
    porcentaje_de_ocupacion: calcularDiferenciaPorcentual(
      data.porcentaje_de_ocupacion,
      dataBase.porcentaje_de_ocupacion
    ),
    tiempo_promedio_de_espera: calcularDiferenciaPorcentual(
      data.tiempo_promedio_de_espera,
      dataBase.tiempo_promedio_de_espera
    ),
    clientes_atendidos: calcularDiferenciaPorcentual(
      data.clientes_atendidos,
      dataBase.clientes_atendidos
    ),
    clientes_no_atendidos: calcularDiferenciaPorcentual(
      data.clientes_no_atendidos,
      dataBase.clientes_no_atendidos
    ),
    colas: {},
  };

  if (data.colas.principal && dataBase.colas.principal) {
    comparativo.colas.principal = compararMetricasCola(
      data.colas.principal,
      dataBase.colas.principal
    );
  }

  if (data.colas.con_prioridad && dataBase.colas.con_prioridad) {
    comparativo.colas.con_prioridad = compararMetricasCola(
      data.colas.con_prioridad,
      dataBase.colas.con_prioridad
    );
    comparativo.colas.sin_prioridad = compararMetricasCola(
      data.colas.sin_prioridad,
      dataBase.colas.sin_prioridad
    );
  }

  // Si uno tiene colas con prioridad y el otro cola única, comparar cada cola de prioridad contra la principal
  let dataConColaPrioridad = null;
  let dataConColaPrincipal = null;
  if (data.colas.principal && dataBase.colas.con_prioridad) {
    dataConColaPrioridad = dataBase;
    dataConColaPrincipal = data;
  } else if (data.colas.con_prioridad && dataBase.colas.principal) {
    dataConColaPrioridad = data;
    dataConColaPrincipal = dataBase;
  }

  if (dataConColaPrioridad && dataConColaPrincipal) {
    comparativo.colas.con_prioridad = compararMetricasCola(
      dataConColaPrioridad.colas.con_prioridad,
      dataConColaPrincipal.colas.principal
    );
    comparativo.colas.sin_prioridad = compararMetricasCola(
      dataConColaPrioridad.colas.sin_prioridad,
      dataConColaPrincipal.colas.principal
    );
  }

  return comparativo;
};

/**
 * Genera el resumen completo de métricas por servicio, valores máximos globales
 * y análisis comparativos a partir de la última fila de simulación.
 * @param {object|null} ultimaFila - Última fila válida del vector de estado.
 * @param {string[]} listaServicios - Claves de todos los servicios simulados.
 * @param {object} config - Configuración completa de la simulación.
 * @returns {object} Objeto estructurado con métricas, máximos y comparativas.
 */
export const generarMetricas = (ultimaFila, listaServicios, config) => {
  const metricas = {
    tiempo_simulacion: ultimaFila ? ultimaFila.reloj : 0,
    servicios: {},
    analisis_comparativos: {},
    valores_maximos: {
      tiempo_de_espera: { valor: 0, servicio: null },
      clientes_atendidos: { valor: 0, servicio: null },
      clientes_no_atendidos: { valor: 0, servicio: null },
      porcentaje_de_ocupacion: { valor: 0, servicio: null },
      maxima_cola: { valor: 0, servicio: null },
    },
  };

  if (!ultimaFila) {
    return metricas;
  }

  const tiempoTotal =
    metricas.tiempo_simulacion > 0 ? metricas.tiempo_simulacion : 1;

  listaServicios.forEach((servicio) => {
    const datosServicio = ultimaFila[servicio];
    if (!datosServicio) return;

    const acumuladores = datosServicio.acumuladores_y_contadores || {};
    const porcentajeOcupacion = calcularPorcentajeOcupacion(
      servicio,
      datosServicio,
      config,
      tiempoTotal
    );

    const tienePrioridad =
      Boolean(datosServicio.cola_con_prioridad) &&
      Boolean(datosServicio.cola_sin_prioridad);

    const clientesAtendidosGlobal = tienePrioridad
      ? (acumuladores.clientes_atendidos_cp || 0) +
        (acumuladores.clientes_atendidos_sp || 0)
      : acumuladores.clientes_atendidos || 0;

    const clientesNoAtendidosGlobal = tienePrioridad
      ? (datosServicio.cola_con_prioridad.clientes_en_cola || 0) +
        (datosServicio.cola_sin_prioridad.clientes_en_cola || 0)
      : datosServicio.cola?.clientes_en_cola || 0;

    const tiemposEsperaTotales = tienePrioridad
      ? (datosServicio.cola_con_prioridad.tiempos_de_espera_acumulados || 0) +
        (datosServicio.cola_sin_prioridad.tiempos_de_espera_acumulados || 0)
      : datosServicio.cola?.tiempos_de_espera_acumulados || 0;

    const tiempoPromedioEsperaGlobal = calcularPromedio(
      tiemposEsperaTotales,
      clientesAtendidosGlobal
    );

    const metricasServicio = {
      porcentaje_de_ocupacion: porcentajeOcupacion,
      tiempo_promedio_de_espera: tiempoPromedioEsperaGlobal,
      clientes_atendidos: clientesAtendidosGlobal,
      clientes_no_atendidos: clientesNoAtendidosGlobal,
      colas: {},
    };

    metricas.servicios[servicio] = metricasServicio;

    actualizarValorMaximo(
      metricas.valores_maximos,
      'tiempo_de_espera',
      tiempoPromedioEsperaGlobal,
      servicio
    );
    actualizarValorMaximo(
      metricas.valores_maximos,
      'clientes_atendidos',
      clientesAtendidosGlobal,
      servicio
    );
    actualizarValorMaximo(
      metricas.valores_maximos,
      'clientes_no_atendidos',
      clientesNoAtendidosGlobal,
      servicio
    );
    actualizarValorMaximo(
      metricas.valores_maximos,
      'porcentaje_de_ocupacion',
      porcentajeOcupacion,
      servicio
    );

    if (datosServicio.cola) {
      registrarColaEnMetricas(
        metricasServicio,
        metricas.valores_maximos,
        servicio,
        'principal',
        datosServicio.cola,
        acumuladores.clientes_atendidos || 0
      );
    }

    if (datosServicio.cola_con_prioridad) {
      registrarColaEnMetricas(
        metricasServicio,
        metricas.valores_maximos,
        servicio,
        'con_prioridad',
        datosServicio.cola_con_prioridad,
        acumuladores.clientes_atendidos_cp || 0
      );
    }

    if (datosServicio.cola_sin_prioridad) {
      registrarColaEnMetricas(
        metricasServicio,
        metricas.valores_maximos,
        servicio,
        'sin_prioridad',
        datosServicio.cola_sin_prioridad,
        acumuladores.clientes_atendidos_sp || 0
      );
    }
  });

  listaServicios.forEach((servicio) => {
    const comparativo = construirAnalisisComparativo(
      servicio,
      metricas,
      config
    );
    if (comparativo) {
      metricas.analisis_comparativos[servicio] = comparativo;
    }
  });

  return metricas;
};

// ==================== BÚSQUEDA EN EVENTOS Y COLAS ====================

/**
 * Busca el evento más próximo en la agenda que cumpla los filtros indicados.
 * Ordena `eventos` cronológicamente por `hora` y opcionalmente lo extrae.
 * @param {object} params - Criterios de búsqueda.
 * @param {object[]} [params.eventos=[]] - Lista de eventos pendientes.
 * @param {string|null} [params.servicio=null] - Clave de servicio a filtrar.
 * @param {string|null} [params.servidor=null] - Identificador de servidor a filtrar.
 * @param {boolean} [params.suspendido=false] - Si busca eventos suspendidos por ausencia.
 * @param {boolean} [params.interrumpido=false] - Si busca eventos interrumpidos por prioridad.
 * @param {string|null} [params.tipo=null] - Tipo de evento (`llegada_de_cliente`, `fin_de_atencion`, etc.).
 * @param {string|null} [params.cola=null] - Nombre de cola a filtrar.
 * @param {boolean} [params.remover=true] - Si debe eliminar el evento encontrado de la lista.
 * @returns {object|null} Evento encontrado o `null` si no existe coincidencia.
 */
export const encontrarProximoEvento = ({
  eventos = [],
  servicio = null,
  servidor = null,
  suspendido = false,
  interrumpido = false,
  tipo = null,
  cola = null,
  remover = true,
}) => {
  eventos.sort((a, b) => a.hora - b.hora);

  const indice = eventos.findIndex((eventoActual) => {
    const cumpleServicio =
      servicio === null || eventoActual.servicio === servicio;
    const cumpleTipo = tipo === null || eventoActual.tipo === tipo;
    const cumpleCola = cola === null || eventoActual.cola === cola;
    const cumpleServidor =
      servidor === null || eventoActual.servidor === servidor;

    const esInterrumpido = Boolean(eventoActual.interrumpido);
    const esSuspendido = Boolean(eventoActual.suspendido);

    return (
      cumpleServicio &&
      cumpleTipo &&
      cumpleCola &&
      cumpleServidor &&
      esInterrumpido === interrumpido &&
      esSuspendido === suspendido
    );
  });

  if (indice === -1) {
    return null;
  }

  if (remover) {
    return eventos.splice(indice, 1)[0];
  }

  return eventos[indice];
};

/**
 * Extrae y retorna el cliente más antiguo de una cola (FIFO por hora de ingreso).
 * @param {object[]} cola - Cola de clientes esperando atención.
 * @param {number} reloj - Reloj actual de la simulación.
 * @returns {object|null} Cliente extraído o `null` si la cola está vacía.
 */
export const encontrarClienteMasAntiguo = (cola, reloj) => {
  if (!cola || cola.length === 0) {
    return null;
  }

  cola.sort((a, b) => a.hora_de_ingreso - b.hora_de_ingreso);

  const indice = cola.findIndex((cliente) => cliente.hora_de_ingreso <= reloj);
  if (indice !== -1) {
    return cola.splice(indice, 1)[0];
  }

  return cola.shift() || null;
};

// ==================== GENERACIÓN DINÁMICA DE PLANTILLAS ====================

/**
 * Construye el objeto inicial de una cola vacía para el vector de estado.
 * @returns {{ clientes_en_cola: number, tiempos_de_espera_acumulados: number, longitud_maxima: number }}
 */
const crearEstructuraColaVacia = () => ({
  clientes_en_cola: 0,
  tiempos_de_espera_acumulados: 0,
  longitud_maxima: 0,
});

/**
 * Genera la estructura inicial de estado de un servicio dentro de una fila.
 * @param {object} servicio - Configuración del servicio.
 * @returns {object} Estructura inicial del servicio.
 */
const generarEstructuraServicio = (servicio) => {
  const estructura = {};
  const configEspecial = servicio.configuracion_especial || {};
  const tienePrioridad = Boolean(configEspecial.prioridad);
  const tienePrioridadPreemptiva =
    tienePrioridad && configEspecial.tipo_prioridad === 'preemptiva';
  const servidoresPeriodicos = configEspecial.servidores_periodicos || [];
  const cantidadServidores = servicio.cantidad_de_servidores || 0;

  if (servicio.tasa_de_llegada > 0) {
    estructura.llegada_de_cliente = {
      rnd: null,
      tiempo_entre_llegada: null,
      hora_de_llegada: null,
    };
  }

  if (tienePrioridad) {
    estructura.prioridad = { rnd: null, tipo_prioridad: null };
    estructura.cola_sin_prioridad = crearEstructuraColaVacia();
    estructura.cola_con_prioridad = crearEstructuraColaVacia();
  } else {
    estructura.cola = crearEstructuraColaVacia();
  }

  estructura.servidores = {
    tiempos_de_ocupacion_acumulados: 0,
  };

  estructura.fin_de_atencion = {
    rnd: null,
    tiempo_de_atencion: null,
  };

  // Primero se registran los servidores periódicos y luego los regulares
  servidoresPeriodicos.forEach((_, index) => {
    const id = index + 1;
    estructura.servidores[`servidor_periodico_${id}`] = {
      estado: 'libre',
      tiempo_remanente_ausencia: null,
      ...(tienePrioridadPreemptiva && { tiempo_remanente_prioridad: null }),
    };
    estructura.fin_de_atencion[
      `hora_de_fin_de_atencion_servidor_periodico_${id}`
    ] = null;
  });

  for (let i = servidoresPeriodicos.length + 1; i <= cantidadServidores; i++) {
    estructura.servidores[`servidor_${i}`] = {
      estado: 'libre',
      ...(tienePrioridadPreemptiva && { tiempo_remanente_prioridad: null }),
    };
    estructura.fin_de_atencion[`hora_de_fin_de_atencion_servidor_${i}`] = null;
  }

  if (configEspecial.subsiguiente) {
    estructura.servicio_subsiguiente = {
      rnd: null,
      servicio: null,
    };
  }

  estructura.acumuladores_y_contadores = tienePrioridad
    ? { clientes_atendidos_cp: 0, clientes_atendidos_sp: 0 }
    : { clientes_atendidos: 0 };

  return estructura;
};

/**
 * Genera la plantilla base de una fila del vector de estado según la configuración.
 * @param {object} config - Configuración completa de la simulación.
 * @returns {object} Fila plantilla con todos los servicios inicializados.
 */
export const generarPlantillaFila = (config) => {
  const plantillaFila = {
    simulacion: null,
    evento: null,
    reloj: null,
  };

  Object.values(config.servicios).forEach((servicio) => {
    plantillaFila[servicio.key] = generarEstructuraServicio(servicio);
  });

  return plantillaFila;
};

/** Crea una definición de columna hoja para las cabeceras de la tabla. */
const crearColumna = (name, key, rowspan = 1, colspan = 1) => ({
  name,
  colspan,
  rowspan,
  key,
});

/** Suma los colspan de un listado de cabeceras hijas. */
const sumarColspan = (subheaders) =>
  subheaders.reduce((total, header) => total + header.colspan, 0);

/** Crea un grupo de cabecera calculando su `colspan` a partir de sus subcabeceras. */
const crearGrupoCabecera = (name, key, subheaders) => ({
  name,
  colspan: sumarColspan(subheaders),
  rowspan: 1,
  key,
  subheaders,
});

/** Genera el bloque de subcabeceras correspondiente a una cola. */
const crearCabeceraCola = (name, key) =>
  crearGrupoCabecera(name, key, [
    crearColumna('Clientes en cola', 'clientes_en_cola'),
    crearColumna(
      'Tiempos de espera acumulados',
      'tiempos_de_espera_acumulados'
    ),
    crearColumna('Longitud máxima', 'longitud_maxima'),
  ]);

/** Genera el grupo de cabeceras para los servidores de un servicio. */
const crearCabecerasServidores = (
  servicio,
  servidoresPeriodicos,
  tienePrioridadPreemptiva
) => {
  const subheaders = [];

  servidoresPeriodicos.forEach((_, index) => {
    const id = index + 1;
    const colsServidor = [
      crearColumna('Estado', 'estado'),
      crearColumna('Tiempo remanente x Ausencia', 'tiempo_remanente_ausencia'),
    ];

    if (tienePrioridadPreemptiva) {
      colsServidor.push(
        crearColumna(
          'Tiempo remanente x Prioridad',
          'tiempo_remanente_prioridad'
        )
      );
    }

    subheaders.push(
      crearGrupoCabecera(
        `Servidor periódico ${id}`,
        `servidor_periodico_${id}`,
        colsServidor
      )
    );
  });

  for (
    let i = servidoresPeriodicos.length + 1;
    i <= servicio.cantidad_de_servidores;
    i++
  ) {
    const colsServidor = [crearColumna('Estado', 'estado')];

    if (tienePrioridadPreemptiva) {
      colsServidor.push(
        crearColumna(
          'Tiempo remanente x Prioridad',
          'tiempo_remanente_prioridad'
        )
      );
    }

    subheaders.push(
      crearGrupoCabecera(`Servidor ${i}`, `servidor_${i}`, colsServidor)
    );
  }

  subheaders.push(
    crearColumna(
      'Tiempos de ocupacion acumulados',
      'tiempos_de_ocupacion_acumulados'
    )
  );

  return crearGrupoCabecera('Servidores', 'servidores', subheaders);
};

/** Genera el grupo de cabeceras para los fines de atención de un servicio. */
const crearCabecerasFinAtencion = (servicio, servidoresPeriodicos) => {
  const subheaders = [
    crearColumna('RND', 'rnd'),
    crearColumna('Tiempo de atención', 'tiempo_de_atencion'),
  ];

  servidoresPeriodicos.forEach((_, index) => {
    const id = index + 1;
    subheaders.push(
      crearColumna(
        `Fin de atención servidor periódico ${id}`,
        `hora_de_fin_de_atencion_servidor_periodico_${id}`
      )
    );
  });

  for (
    let i = servidoresPeriodicos.length + 1;
    i <= servicio.cantidad_de_servidores;
    i++
  ) {
    subheaders.push(
      crearColumna(
        `Fin de atención servidor ${i}`,
        `hora_de_fin_de_atencion_servidor_${i}`
      )
    );
  }

  return crearGrupoCabecera('Fin de atención', 'fin_de_atencion', subheaders);
};

/**
 * Genera la definición jerárquica de cabeceras para la tabla del vector de estado.
 * @param {object} config - Configuración completa de la simulación.
 * @returns {object[]} Arreglo de cabeceras de primer nivel.
 */
export const generarPlantillaCabeceras = (config) => {
  const cabeceras = [
    crearColumna('Simulacion', 'simulacion', 3),
    crearColumna('Evento', 'evento', 4),
    crearColumna('Reloj', 'reloj', 3),
  ];

  Object.values(config.servicios).forEach((servicio) => {
    const configEspecial = servicio.configuracion_especial || {};
    const servidoresPeriodicos = configEspecial.servidores_periodicos || [];
    const tienePrioridadPreemptiva =
      Boolean(configEspecial.prioridad) &&
      configEspecial.tipo_prioridad === 'preemptiva';

    const subheaders = [];

    if (servicio.tasa_de_llegada > 0) {
      subheaders.push(
        crearGrupoCabecera('Llegada de cliente', 'llegada_de_cliente', [
          crearColumna('RND', 'rnd'),
          crearColumna('Tiempo entre llegada', 'tiempo_entre_llegada'),
          crearColumna('Hora de llegada', 'hora_de_llegada'),
        ])
      );
    }

    if (configEspecial.prioridad) {
      subheaders.push(
        crearGrupoCabecera('Prioridad', 'prioridad', [
          crearColumna('RND', 'rnd'),
          crearColumna('Tipo de Prioridad', 'tipo_prioridad'),
        ]),
        crearCabeceraCola('Cola sin prioridad', 'cola_sin_prioridad'),
        crearCabeceraCola('Cola con prioridad', 'cola_con_prioridad')
      );
    } else {
      subheaders.push(crearCabeceraCola('Cola', 'cola'));
    }

    subheaders.push(
      crearCabecerasServidores(
        servicio,
        servidoresPeriodicos,
        tienePrioridadPreemptiva
      )
    );

    if (configEspecial.subsiguiente) {
      subheaders.push(
        crearGrupoCabecera('Servicio subsiguiente', 'servicio_subsiguiente', [
          crearColumna('RND', 'rnd'),
          crearColumna('Servicio', 'servicio'),
        ])
      );
    }

    subheaders.push(crearCabecerasFinAtencion(servicio, servidoresPeriodicos));

    cabeceras.push(
      crearGrupoCabecera(servicio.nombre, servicio.key, subheaders)
    );
  });

  return cabeceras;
};
