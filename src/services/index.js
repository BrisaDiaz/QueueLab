/**
 * Motor principal de simulación de eventos discretos para colas multiservicio.
 * Gestiona la agenda de eventos, prioridades (preemptiva y no preemptiva),
 * ausencias periódicas de servidores, servicios subsiguientes y generación de métricas.
 */

import { generarAleatorio, generadorExponencial } from './generadores.js';
import { abreviaciones } from './config.js';
import {
  setNullsFila,
  generarMetricas,
  encontrarProximoEvento,
  encontrarClienteMasAntiguo,
  generarPlantillaFila,
  generarPlantillaCabeceras,
} from './helpers.js';

const SAFEGUARD_MAX_ITERATIONS = 2000000;

// ==================== UTILIDADES DE CONFIGURACIÓN Y ESTADO ====================

/**
 * Realiza una copia profunda rápida de objetos planos y arreglos del estado.
 * @param {*} valor - Valor u objeto a clonar.
 * @returns {*} Copia independiente del valor.
 */
const clonarEstado = (valor) => {
  if (valor === null || typeof valor !== 'object') {
    return valor;
  }

  if (Array.isArray(valor)) {
    return valor.map(clonarEstado);
  }

  const copia = {};
  Object.keys(valor).forEach((key) => {
    copia[key] = clonarEstado(valor[key]);
  });
  return copia;
};

/**
 * Indica si un servicio tiene habilitada la gestión de prioridades.
 * @param {string} servicioKey - Clave del servicio.
 * @param {object} config - Configuración de la simulación.
 * @returns {boolean}
 */
const tieneConfiguracionPrioridad = (servicioKey, config) =>
  Boolean(config.servicios?.[servicioKey]?.configuracion_especial?.prioridad);

/**
 * Indica si un servicio utiliza prioridad preemptiva (interrupción de atención).
 * @param {string} servicioKey - Clave del servicio.
 * @param {object} config - Configuración de la simulación.
 * @returns {boolean}
 */
const esPrioridadPreemptiva = (servicioKey, config) =>
  config.servicios?.[servicioKey]?.configuracion_especial?.tipo_prioridad ===
  'preemptiva';

/**
 * Obtiene la probabilidad (en [0, 1]) de que un cliente tenga prioridad alta.
 * @param {string} servicioKey - Clave del servicio.
 * @param {object} config - Configuración de la simulación.
 * @returns {number} Probabilidad decimal (por defecto 0.2).
 */
const obtenerPorcentajePrioridad = (servicioKey, config) => {
  const porcentaje =
    config.servicios?.[servicioKey]?.configuracion_especial
      ?.porcentaje_prioridad;
  return porcentaje ? porcentaje / 100 : 0.2;
};

/**
 * Retorna la configuración especial de ausencia si el servicio posee
 * al menos un servidor periódico con tiempos válidos.
 * @param {string} servicioKey - Clave del servicio.
 * @param {object} config - Configuración de la simulación.
 * @returns {object|null} Configuración especial del servicio o `null`.
 */
const tieneConfiguracionAusencia = (servicioKey, config) => {
  const configEspecial = config.servicios?.[servicioKey]?.configuracion_especial;
  const servidoresPeriodicos = configEspecial?.servidores_periodicos;

  if (!configEspecial?.ausencia || !servidoresPeriodicos?.length) {
    return null;
  }

  const tieneConfigValida = servidoresPeriodicos.some(
    (servidor) =>
      servidor.duracion_de_ausencia > 0 || servidor.intervalo_de_ausencia > 0
  );

  return tieneConfigValida ? configEspecial : null;
};

/**
 * Retorna la configuración especial si el servicio deriva a servicios subsiguientes.
 * @param {string} servicioKey - Clave del servicio.
 * @param {object} config - Configuración de la simulación.
 * @returns {object|null} Configuración especial o `null`.
 */
const tieneConfiguracionSubsiguiente = (servicioKey, config) => {
  const configEspecial = config.servicios?.[servicioKey]?.configuracion_especial;
  return configEspecial?.subsiguiente ? configEspecial : null;
};

/**
 * Obtiene la lista de servicios subsiguientes configurados para un servicio.
 * @param {string} servicioKey - Clave del servicio.
 * @param {object} config - Configuración de la simulación.
 * @returns {object[]} Arreglo de reglas `{ servicio, porcentaje }`.
 */
const obtenerServiciosSubsiguientes = (servicioKey, config) =>
  config.servicios?.[servicioKey]?.configuracion_especial
    ?.servicios_subsiguientes || [];

/**
 * Selecciona un servicio subsiguiente usando un aleatorio uniforme y los
 * porcentajes acumulados configurados.
 * @param {number} rnd - Número aleatorio en [0, 1).
 * @param {object[]} serviciosSubsiguientes - Reglas de derivación.
 * @returns {string} Clave/nombre del servicio seleccionado o `'Ninguno'`.
 */
const seleccionarServicioSubsiguiente = (rnd, serviciosSubsiguientes) => {
  const porcentajeRnd = rnd * 100;
  let acumulado = 0;

  for (const servicioConfig of serviciosSubsiguientes) {
    acumulado += parseFloat(servicioConfig.porcentaje || 0);
    if (porcentajeRnd <= acumulado) {
      return servicioConfig.servicio;
    }
  }

  return 'Ninguno';
};

/**
 * Extrae el índice base 0 de un identificador `servidor_periodico_N`.
 * @param {string} servidorId - Identificador del servidor periódico.
 * @returns {number} Índice del servidor en el arreglo de configuración.
 */
const obtenerIndiceServidorPeriodico = (servidorId) => {
  const match = String(servidorId).match(/servidor_periodico_(\d+)/);
  return match ? parseInt(match[1], 10) - 1 : 0;
};

/**
 * Genera una abreviatura única a partir del nombre o clave de un servicio.
 * @param {string} nombre - Nombre o clave del servicio.
 * @param {object} [abreviacionesExistentes=abreviaciones] - Mapa de abreviaciones en uso.
 * @returns {string} Abreviatura única de hasta 5 caracteres.
 */
export const generarAbreviaturaUnica = (
  nombre,
  abreviacionesExistentes = abreviaciones
) => {
  const palabras = nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[\s_]+/)
    .filter((palabra) => palabra.length > 0);

  let base = palabras
    .map((palabra) => palabra.charAt(0).toUpperCase())
    .join('')
    .substring(0, 5);

  if (base.length < 2 && palabras.length > 0) {
    base = palabras[0].substring(0, 3).toUpperCase();
  }

  const valoresEnUso = new Set(Object.values(abreviacionesExistentes));
  let abreviatura = base;
  let contador = 1;

  while (valoresEnUso.has(abreviatura)) {
    const prefijo = base.length >= 4 ? base.substring(0, 3) : base;
    abreviatura = `${prefijo}${contador}`;
    contador += 1;
  }

  return abreviatura;
};

/**
 * Obtiene la abreviatura de un servicio desde el mapa local de la simulación.
 * @param {string} servicio - Clave del servicio.
 * @param {object} mapaAbreviaciones - Mapa local de abreviaciones.
 * @returns {string} Abreviatura del servicio.
 */
const obtenerAbreviacion = (servicio, mapaAbreviaciones) =>
  mapaAbreviaciones[servicio] || servicio.substring(0, 3);

/**
 * Busca todos los servidores actualmente libres de un servicio en la fila dada.
 * @param {string} nombreServicio - Clave del servicio.
 * @param {object} fila - Fila actual del vector de estado.
 * @returns {string[]} Identificadores de servidores con estado `'libre'`.
 */
export const encontrarServidoresLibres = (nombreServicio, fila) => {
  const servidoresLibres = [];

  Object.entries(fila[nombreServicio].servidores).forEach(([clave, valor]) => {
    if (clave.includes('servidor') && valor.estado === 'libre') {
      servidoresLibres.push(clave);
    }
  });

  return servidoresLibres;
};

// ==================== HELPERS DE AGENDA Y COLAS ====================

/**
 * Acumula el tiempo de ocupación de los servidores entre la fila previa y la actual.
 * @param {object} fila - Fila actual del vector de estado.
 * @param {object|null} filaPrevia - Fila del paso anterior.
 * @param {string[]} todosLosServicios - Claves de los servicios simulados.
 */
const acumularTiemposOcupacion = (fila, filaPrevia, todosLosServicios) => {
  if (!filaPrevia) return;

  const deltaTime = fila.reloj - filaPrevia.reloj;
  if (deltaTime <= 0) return;

  todosLosServicios.forEach((servicio) => {
    const servidoresActuales = fila[servicio]?.servidores;
    const servidoresPrevios = filaPrevia[servicio]?.servidores;

    if (!servidoresActuales || !servidoresPrevios) return;
    if (servidoresActuales.tiempos_de_ocupacion_acumulados === undefined) {
      return;
    }

    let servidoresOcupados = 0;
    Object.entries(servidoresPrevios).forEach(([key, servidorPrevio]) => {
      if (
        key.includes('servidor') &&
        key !== 'tiempos_de_ocupacion_acumulados' &&
        servidorPrevio?.estado === 'ocupado'
      ) {
        servidoresOcupados += 1;
      }
    });

    const tiempoPrevio = servidoresPrevios.tiempos_de_ocupacion_acumulados || 0;
    servidoresActuales.tiempos_de_ocupacion_acumulados =
      tiempoPrevio + deltaTime * servidoresOcupados;
  });
};

/**
 * Programa la próxima llegada externa para un servicio con tasa de llegada > 0.
 * @param {object} params - Parámetros de programación.
 */
const programarProximaLlegada = ({
  fila,
  servicio,
  clientesRegistrados,
  eventos,
  config,
  mapaAbreviaciones,
}) => {
  const tasaLlegada = config.servicios[servicio]?.tasa_de_llegada;
  if (!fila[servicio]?.llegada_de_cliente || !(tasaLlegada > 0)) {
    return;
  }

  clientesRegistrados[servicio] += 1;
  const nuevoClienteId = clientesRegistrados[servicio];
  const llegada = generadorExponencial(tasaLlegada);
  const horaLlegada = fila.reloj + llegada.value;

  fila[servicio].llegada_de_cliente.rnd = llegada.rnd;
  fila[servicio].llegada_de_cliente.tiempo_entre_llegada = llegada.value;
  fila[servicio].llegada_de_cliente.hora_de_llegada = horaLlegada;

  eventos.push({
    nombre: `llegada_cliente_${obtenerAbreviacion(
      servicio,
      mapaAbreviaciones
    )}_${nuevoClienteId}`,
    cliente_id: nuevoClienteId,
    servicio,
    tipo: 'llegada_de_cliente',
    hora: horaLlegada,
  });
};

/**
 * Agrega un cliente a la cola especificada y actualiza contadores y máximo histórico.
 * @param {object[]} colaArray - Arreglo en memoria de clientes en cola.
 * @param {object} estadoColaFila - Sección de cola dentro de la fila del vector de estado.
 * @param {number|string} clienteId - Identificador del cliente.
 * @param {number} reloj - Hora actual de ingreso a la cola.
 */
const encolarCliente = (colaArray, estadoColaFila, clienteId, reloj) => {
  colaArray.push({
    cliente_id: clienteId,
    hora_de_ingreso: reloj,
  });

  estadoColaFila.clientes_en_cola += 1;
  if (estadoColaFila.clientes_en_cola > estadoColaFila.longitud_maxima) {
    estadoColaFila.longitud_maxima = estadoColaFila.clientes_en_cola;
  }
};

/**
 * Ocupa un servidor, genera el tiempo de atención y agenda el evento `fin_de_atencion`.
 * @param {object} params - Datos de asignación de atención.
 */
const asignarAtencionEnServidor = ({
  fila,
  servicio,
  servidor,
  clienteId,
  nombreClienteEvento,
  colaOrigen = null,
  esperaEnCola = null,
  config,
  eventos,
  mapaAbreviaciones,
}) => {
  fila[servicio].servidores[servidor].estado = 'ocupado';

  const finAtencion = generadorExponencial(
    config.servicios[servicio].tasa_de_atencion
  );
  const horaFin = fila.reloj + finAtencion.value;

  fila[servicio].fin_de_atencion.rnd = finAtencion.rnd;
  fila[servicio].fin_de_atencion.tiempo_de_atencion = finAtencion.value;
  fila[servicio].fin_de_atencion[`hora_de_fin_de_atencion_${servidor}`] =
    horaFin;

  const eventoFin = {
    nombre: `fin_atencion_${obtenerAbreviacion(
      servicio,
      mapaAbreviaciones
    )}_${nombreClienteEvento}`,
    cliente_id: clienteId,
    servicio,
    tipo: 'fin_de_atencion',
    hora: horaFin,
    tiempo_de_atencion: finAtencion.value,
    servidor,
  };

  if (colaOrigen !== null) {
    eventoFin.cola = colaOrigen;
  }
  if (esperaEnCola !== null) {
    eventoFin.espera_en_cola = esperaEnCola;
  }

  eventos.push(eventoFin);
};

/**
 * Registra en la agenda la próxima ausencia programada de un servidor periódico.
 */
const registrarEventoAusencia = (
  reloj,
  eventos,
  intervalo,
  servicio,
  servidorId,
  mapaAbreviaciones
) => {
  eventos.push({
    nombre: `ausencia_servidor_${obtenerAbreviacion(
      servicio,
      mapaAbreviaciones
    )}`,
    servicio,
    tipo: 'ausencia_servidor',
    servidor: servidorId,
    hora: reloj + intervalo,
  });
};

/**
 * Registra en la agenda el regreso de un servidor periódico ausente.
 */
const registrarEventoRegreso = (
  reloj,
  eventos,
  duracion,
  servicio,
  servidorId,
  mapaAbreviaciones
) => {
  eventos.push({
    nombre: `regreso_servidor_${obtenerAbreviacion(
      servicio,
      mapaAbreviaciones
    )}`,
    servicio,
    tipo: 'regreso_servidor',
    servidor: servidorId,
    hora: reloj + duracion,
  });
};

// ==================== PROCESADORES DE EVENTOS ====================

/**
 * Procesa la llegada de un cliente a un servicio estándar (sin prioridad).
 */
const procesarLlegadaGenerica = ({
  clientesRegistrados,
  evento,
  eventos,
  fila,
  config,
  colas,
  mapaAbreviaciones,
}) => {
  if (!evento.esSubsiguiente) {
    programarProximaLlegada({
      fila,
      servicio: evento.servicio,
      clientesRegistrados,
      eventos,
      config,
      mapaAbreviaciones,
    });
  }

  const servidoresLibres = encontrarServidoresLibres(evento.servicio, fila);
  if (servidoresLibres.length === 0) {
    encolarCliente(
      colas[evento.servicio],
      fila[evento.servicio].cola,
      evento.cliente_id,
      fila.reloj
    );
    return;
  }

  asignarAtencionEnServidor({
    fila,
    servicio: evento.servicio,
    servidor: servidoresLibres[0],
    clienteId: evento.cliente_id,
    nombreClienteEvento: evento.cliente_id,
    config,
    eventos,
    mapaAbreviaciones,
  });
};

/**
 * Procesa el fin de atención en un servicio estándar (sin prioridad).
 */
const procesarFinAtencionGenerica = ({
  fila,
  evento,
  colas,
  config,
  eventos,
  mapaAbreviaciones,
}) => {
  const servicio = evento.servicio;
  fila[servicio].acumuladores_y_contadores.clientes_atendidos += 1;

  const clienteEnCola =
    colas[servicio].length > 0
      ? encontrarClienteMasAntiguo(colas[servicio], fila.reloj)
      : null;

  if (!clienteEnCola) {
    fila[servicio].servidores[evento.servidor].estado = 'libre';
    return;
  }

  const tiempoEspera = evento.hora - clienteEnCola.hora_de_ingreso;
  fila[servicio].cola.clientes_en_cola = Math.max(
    0,
    fila[servicio].cola.clientes_en_cola - 1
  );
  fila[servicio].cola.tiempos_de_espera_acumulados += tiempoEspera;

  asignarAtencionEnServidor({
    fila,
    servicio,
    servidor: evento.servidor,
    clienteId: clienteEnCola.cliente_id,
    nombreClienteEvento: clienteEnCola.cliente_id,
    config,
    eventos,
    mapaAbreviaciones,
  });
};

/**
 * Procesa la llegada de un cliente a un servicio con colas por prioridad
 * (preemptiva o no preemptiva).
 */
const procesarLlegadaConPrioridad = ({
  clientesRegistrados,
  evento,
  eventos,
  fila,
  config,
  colas,
  mapaAbreviaciones,
}) => {
  const servicio = evento.servicio;

  if (!evento.esSubsiguiente) {
    programarProximaLlegada({
      fila,
      servicio,
      clientesRegistrados,
      eventos,
      config,
      mapaAbreviaciones,
    });
  }

  const rndPrioridad = generarAleatorio();
  const probabilidadPrioridad = obtenerPorcentajePrioridad(servicio, config);
  const prioridad = rndPrioridad < probabilidadPrioridad ? 'alta' : 'normal';
  const colaObjetivo =
    prioridad === 'alta' ? 'cola_con_prioridad' : 'cola_sin_prioridad';

  fila[servicio].prioridad.rnd = rndPrioridad;
  fila[servicio].prioridad.tipo_prioridad = prioridad;

  const sufijoPrioridad = prioridad === 'alta' ? 'cp' : 'sp';
  const nombreCliente = `${evento.cliente_id}_${sufijoPrioridad}`;

  if (!evento.esSubsiguiente) {
    fila.evento = `llegada_cliente_${obtenerAbreviacion(
      servicio,
      mapaAbreviaciones
    )}_${nombreCliente}`;
  }

  const servidoresLibres = encontrarServidoresLibres(servicio, fila);
  let servidorAsignado =
    servidoresLibres.length > 0 ? servidoresLibres[0] : null;

  // En prioridad preemptiva, un cliente prioritario interrumpe a uno normal si no hay servidores libres
  if (
    !servidorAsignado &&
    esPrioridadPreemptiva(servicio, config) &&
    prioridad === 'alta' &&
    colas[servicio].cola_con_prioridad.length === 0
  ) {
    const finSinPrioridad = encontrarProximoEvento({
      eventos,
      servicio,
      tipo: 'fin_de_atencion',
      cola: 'cola_sin_prioridad',
    });

    if (finSinPrioridad) {
      servidorAsignado = finSinPrioridad.servidor;
      fila[servicio].servidores[servidorAsignado].tiempo_remanente_prioridad =
        finSinPrioridad.hora - fila.reloj;

      eventos.push({
        ...finSinPrioridad,
        interrumpido: true,
      });
    }
  }

  if (!servidorAsignado) {
    encolarCliente(
      colas[servicio][colaObjetivo],
      fila[servicio][colaObjetivo],
      evento.cliente_id,
      fila.reloj
    );
    return;
  }

  asignarAtencionEnServidor({
    fila,
    servicio,
    servidor: servidorAsignado,
    clienteId: evento.cliente_id,
    nombreClienteEvento: nombreCliente,
    colaOrigen: colaObjetivo,
    esperaEnCola: 0,
    config,
    eventos,
    mapaAbreviaciones,
  });
};

/**
 * Reanuda una atención sin prioridad interrumpida por preempción si existe una pendiente.
 * @returns {boolean} `true` si se reanudó una atención interrumpida.
 */
const intentarReanudarAtencionInterrumpida = ({
  fila,
  servicio,
  servidor,
  eventos,
  config,
}) => {
  const tiempoRemanente =
    fila[servicio].servidores[servidor].tiempo_remanente_prioridad;

  if (!esPrioridadPreemptiva(servicio, config) || !tiempoRemanente) {
    return false;
  }

  const finInterrumpido = encontrarProximoEvento({
    eventos,
    servicio,
    servidor,
    tipo: 'fin_de_atencion',
    cola: 'cola_sin_prioridad',
    interrumpido: true,
  });

  if (!finInterrumpido) {
    return false;
  }

  const nuevaHoraFin = fila.reloj + tiempoRemanente;
  eventos.push({
    ...finInterrumpido,
    interrumpido: false,
    hora: nuevaHoraFin,
  });

  fila[servicio].servidores[servidor].tiempo_remanente_prioridad = null;
  fila[servicio].fin_de_atencion[`hora_de_fin_de_atencion_${servidor}`] =
    nuevaHoraFin;

  return true;
};

/**
 * Procesa el fin de atención en un servicio con colas por prioridad.
 */
const procesarFinAtencionConPrioridad = ({
  fila,
  evento,
  colas,
  config,
  eventos,
  mapaAbreviaciones,
}) => {
  const servicio = evento.servicio;
  const contadores = fila[servicio].acumuladores_y_contadores;

  if (evento.cola === 'cola_con_prioridad') {
    contadores.clientes_atendidos_cp += 1;
  } else {
    contadores.clientes_atendidos_sp += 1;
  }

  let colaActual = 'cola_con_prioridad';
  let atencionReanudada = false;

  if (colas[servicio].cola_con_prioridad.length === 0) {
    colaActual = 'cola_sin_prioridad';
    atencionReanudada = intentarReanudarAtencionInterrumpida({
      fila,
      servicio,
      servidor: evento.servidor,
      eventos,
      config,
    });
  }

  const clienteEnCola =
    !atencionReanudada && colas[servicio][colaActual].length > 0
      ? encontrarClienteMasAntiguo(colas[servicio][colaActual], fila.reloj)
      : null;

  if (!clienteEnCola) {
    if (!atencionReanudada) {
      fila[servicio].servidores[evento.servidor].estado = 'libre';
    }
    return;
  }

  const tiempoEspera = evento.hora - clienteEnCola.hora_de_ingreso;
  fila[servicio][colaActual].clientes_en_cola = Math.max(
    0,
    fila[servicio][colaActual].clientes_en_cola - 1
  );
  fila[servicio][colaActual].tiempos_de_espera_acumulados += tiempoEspera;

  const sufijoPrioridad = colaActual === 'cola_con_prioridad' ? 'cp' : 'sp';
  asignarAtencionEnServidor({
    fila,
    servicio,
    servidor: evento.servidor,
    clienteId: clienteEnCola.cliente_id,
    nombreClienteEvento: `${clienteEnCola.cliente_id}_${sufijoPrioridad}`,
    colaOrigen: colaActual,
    esperaEnCola: tiempoEspera,
    config,
    eventos,
    mapaAbreviaciones,
  });
};

/**
 * Evalúa y ejecuta la derivación de un cliente hacia un servicio subsiguiente
 * luego de finalizar su atención actual.
 */
const procesarServiciosSubsiguientes = ({
  evento,
  fila,
  eventos,
  colas,
  config,
  clientesRegistrados,
  mapaAbreviaciones,
}) => {
  const serviciosSubsiguientes = obtenerServiciosSubsiguientes(
    evento.servicio,
    config
  );
  if (!serviciosSubsiguientes.length) return;

  const rndSubsiguiente = generarAleatorio();
  const seleccionado = seleccionarServicioSubsiguiente(
    rndSubsiguiente,
    serviciosSubsiguientes
  );

  fila[evento.servicio].servicio_subsiguiente.rnd = rndSubsiguiente;

  if (seleccionado === 'Ninguno') {
    fila[evento.servicio].servicio_subsiguiente.servicio = 'Ninguno';
    return;
  }

  const servicioDestinoKey = Object.keys(mapaAbreviaciones).find(
    (key) => mapaAbreviaciones[key] === seleccionado || key === seleccionado
  );
  const servicioDestino = servicioDestinoKey || seleccionado;
  const abreviacionDestino = servicioDestinoKey
    ? mapaAbreviaciones[servicioDestinoKey]
    : seleccionado;

  fila[evento.servicio].servicio_subsiguiente.servicio = abreviacionDestino;

  const eventoSubsiguiente = {
    nombre: `llegada_subsiguiente_${abreviacionDestino}_${evento.cliente_id}`,
    cliente_id: evento.cliente_id,
    servicio: servicioDestino,
    tipo: 'llegada_de_cliente',
    hora: evento.hora,
    esSubsiguiente: true,
  };

  if (tieneConfiguracionPrioridad(servicioDestino, config)) {
    procesarLlegadaConPrioridad({
      clientesRegistrados,
      evento: eventoSubsiguiente,
      eventos,
      fila,
      config,
      colas,
      mapaAbreviaciones,
    });
  } else {
    procesarLlegadaGenerica({
      clientesRegistrados,
      evento: eventoSubsiguiente,
      eventos,
      fila,
      config,
      colas,
      mapaAbreviaciones,
    });
  }
};

/**
 * Procesa el inicio de ausencia de un servidor periódico, suspendiendo su atención
 * en curso si estuviera ocupado y programando su evento de regreso.
 */
const procesarAusenciaServidor = ({
  evento,
  fila,
  eventos,
  config,
  mapaAbreviaciones,
}) => {
  const configAusencia = tieneConfiguracionAusencia(evento.servicio, config);
  if (!configAusencia) return;

  const servidorId = evento.servidor || 'servidor_periodico_1';
  const servidorEstado = fila[evento.servicio].servidores[servidorId];

  if (servidorEstado?.estado === 'ocupado') {
    const eventoFinAtencion = encontrarProximoEvento({
      eventos,
      servicio: evento.servicio,
      servidor: servidorId,
      tipo: 'fin_de_atencion',
    });

    if (eventoFinAtencion) {
      servidorEstado.tiempo_remanente_ausencia =
        eventoFinAtencion.hora - fila.reloj;
      eventos.push({ ...eventoFinAtencion, suspendido: true });
    }
  }

  servidorEstado.estado = 'ausente';

  const indiceServidor = obtenerIndiceServidorPeriodico(servidorId);
  const duracionAusencia =
    configAusencia.servidores_periodicos[indiceServidor]?.duracion_de_ausencia;

  registrarEventoRegreso(
    evento.hora,
    eventos,
    duracionAusencia,
    evento.servicio,
    servidorId,
    mapaAbreviaciones
  );
};

/**
 * Procesa el regreso de un servidor periódico tras su ausencia: reprograma
 * la próxima ausencia y reanuda trabajo suspendido o atiende desde la cola.
 */
const procesarRegresoServidor = ({
  evento,
  fila,
  eventos,
  colas,
  config,
  mapaAbreviaciones,
}) => {
  const configAusencia = tieneConfiguracionAusencia(evento.servicio, config);
  if (!configAusencia) return;

  const servicio = evento.servicio;
  const servidorId = evento.servidor || 'servidor_periodico_1';
  const servidorEstado = fila[servicio].servidores[servidorId];

  servidorEstado.estado = 'libre';

  const indiceServidor = obtenerIndiceServidorPeriodico(servidorId);
  const intervaloAusencia =
    configAusencia.servidores_periodicos[indiceServidor]?.intervalo_de_ausencia;

  registrarEventoAusencia(
    evento.hora,
    eventos,
    intervaloAusencia,
    servicio,
    servidorId,
    mapaAbreviaciones
  );

  // Priorizar atención suspendida antes de tomar un cliente en espera
  const eventoSuspendido = encontrarProximoEvento({
    eventos,
    servicio,
    servidor: servidorId,
    suspendido: true,
  });

  if (eventoSuspendido) {
    const tiempoRemanente = servidorEstado.tiempo_remanente_ausencia;
    servidorEstado.tiempo_remanente_ausencia = null;
    servidorEstado.estado = 'ocupado';

    const nuevaHoraFin = fila.reloj + tiempoRemanente;
    fila[servicio].fin_de_atencion[`hora_de_fin_de_atencion_${servidorId}`] =
      nuevaHoraFin;

    eventos.push({
      ...eventoSuspendido,
      suspendido: false,
      hora: nuevaHoraFin,
    });
    return;
  }

  // Si el servicio usa prioridad, priorizar cola_con_prioridad sobre cola_sin_prioridad
  const tienePrioridad = tieneConfiguracionPrioridad(servicio, config);
  let colaNombre = null;
  let colaArray = colas[servicio];
  let estadoColaFila = fila[servicio].cola;

  if (tienePrioridad) {
    if (colas[servicio].cola_con_prioridad.length > 0) {
      colaNombre = 'cola_con_prioridad';
    } else if (colas[servicio].cola_sin_prioridad.length > 0) {
      colaNombre = 'cola_sin_prioridad';
    }
    if (!colaNombre) return;

    colaArray = colas[servicio][colaNombre];
    estadoColaFila = fila[servicio][colaNombre];
  }

  if (!colaArray || colaArray.length === 0) return;

  const clienteEnCola = encontrarClienteMasAntiguo(colaArray, fila.reloj);
  if (!clienteEnCola) return;

  const tiempoEspera = fila.reloj - clienteEnCola.hora_de_ingreso;
  estadoColaFila.tiempos_de_espera_acumulados += tiempoEspera;
  estadoColaFila.clientes_en_cola = Math.max(
    0,
    estadoColaFila.clientes_en_cola - 1
  );

  const nombreClienteEvento = tienePrioridad
    ? `${clienteEnCola.cliente_id}_${
        colaNombre === 'cola_con_prioridad' ? 'cp' : 'sp'
      }`
    : clienteEnCola.cliente_id;

  asignarAtencionEnServidor({
    fila,
    servicio,
    servidor: servidorId,
    clienteId: clienteEnCola.cliente_id,
    nombreClienteEvento,
    colaOrigen: colaNombre,
    esperaEnCola: tiempoEspera,
    config,
    eventos,
    mapaAbreviaciones,
  });
};

/**
 * Despacha el evento actual al procesador correspondiente según su tipo.
 */
const procesarEvento = ({
  evento,
  filaActual,
  eventos,
  colas,
  config,
  clientesRegistrados,
  mapaAbreviaciones,
}) => {
  switch (evento.tipo) {
    case 'llegada_de_cliente':
      if (tieneConfiguracionPrioridad(evento.servicio, config)) {
        procesarLlegadaConPrioridad({
          clientesRegistrados,
          evento,
          eventos,
          fila: filaActual,
          config,
          colas,
          mapaAbreviaciones,
        });
      } else {
        procesarLlegadaGenerica({
          clientesRegistrados,
          evento,
          eventos,
          fila: filaActual,
          config,
          colas,
          mapaAbreviaciones,
        });
      }
      break;

    case 'fin_de_atencion':
      if (tieneConfiguracionSubsiguiente(evento.servicio, config)) {
        procesarServiciosSubsiguientes({
          evento,
          fila: filaActual,
          eventos,
          colas,
          config,
          clientesRegistrados,
          mapaAbreviaciones,
        });
      }

      if (tieneConfiguracionPrioridad(evento.servicio, config)) {
        procesarFinAtencionConPrioridad({
          fila: filaActual,
          evento,
          colas,
          config,
          eventos,
          mapaAbreviaciones,
        });
      } else {
        procesarFinAtencionGenerica({
          fila: filaActual,
          evento,
          colas,
          config,
          eventos,
          mapaAbreviaciones,
        });
      }
      break;

    case 'ausencia_servidor':
      procesarAusenciaServidor({
        evento,
        fila: filaActual,
        eventos,
        config,
        mapaAbreviaciones,
      });
      break;

    case 'regreso_servidor':
      procesarRegresoServidor({
        evento,
        fila: filaActual,
        eventos,
        colas,
        config,
        mapaAbreviaciones,
      });
      break;

    default:
      break;
  }
};

// ==================== INICIALIZACIÓN Y GESTIÓN DE SIMULACIÓN ====================

/**
 * Construye un mapa local de abreviaciones para la corrida actual sin mutar
 * el diccionario global importado.
 */
const inicializarMapaAbreviaciones = (todosLosServicios) => {
  const mapa = { ...abreviaciones };

  todosLosServicios.forEach((servicio) => {
    if (!mapa[servicio]) {
      mapa[servicio] = generarAbreviaturaUnica(servicio, mapa);
    }
  });

  return mapa;
};

/**
 * Inicializa el estado inicial (fila 0) con las primeras llegadas y ausencias.
 */
const inicializarSimulacion = ({
  config,
  eventos,
  clientesRegistrados,
  todosLosServicios,
  plantillaFilaBase,
  mapaAbreviaciones,
}) => {
  const fila = clonarEstado(plantillaFilaBase);
  fila.simulacion = 0;
  fila.evento = 'Inicio';
  fila.reloj = 0;

  todosLosServicios.forEach((servicio) => {
    const tasaLlegada = config.servicios[servicio]?.tasa_de_llegada;
    if (tasaLlegada > 0 && fila[servicio]?.llegada_de_cliente) {
      programarProximaLlegada({
        fila,
        servicio,
        clientesRegistrados,
        eventos,
        config,
        mapaAbreviaciones,
      });
    }

    const configAusencia = tieneConfiguracionAusencia(servicio, config);
    if (configAusencia) {
      configAusencia.servidores_periodicos.forEach((servidor, index) => {
        registrarEventoAusencia(
          fila.reloj,
          eventos,
          servidor.intervalo_de_ausencia,
          servicio,
          `servidor_periodico_${index + 1}`,
          mapaAbreviaciones
        );
      });
    }
  });

  return fila;
};

/**
 * Ejecuta una corrida completa de simulación según la configuración recibida.
 * @param {object} config - Configuración de parámetros de simulación y servicios.
 * @returns {{ cabeceras: object[], filas: object[], metricas: object }}
 * Cabeceras de tabla, subconjunto de filas a mostrar y métricas calculadas.
 */
export const gestorSimulacion = (config) => {
  const plantillaFila = generarPlantillaFila(config);
  const plantillaCabeceras = generarPlantillaCabeceras(config);
  const todosLosServicios = Object.keys(config.servicios);
  const mapaAbreviaciones = inicializarMapaAbreviaciones(todosLosServicios);

  const eventos = [];
  const filasParaDisplay = [];
  const clientesRegistrados = {};
  const colas = {};

  todosLosServicios.forEach((servicio) => {
    clientesRegistrados[servicio] = 0;
    colas[servicio] = tieneConfiguracionPrioridad(servicio, config)
      ? { cola_con_prioridad: [], cola_sin_prioridad: [] }
      : [];
  });

  const simularPorTiempo = config.simulacion.tipo_simulacion === 'tiempo';
  const horasASimular = config.simulacion.tiempo_simulacion;
  const cantidadDeFilasObjetivo = config.simulacion.cantidad_de_filas;
  const filaInicioDisplay = config.simulacion.fila_desde - 1;
  const filasAMostrarCount = config.simulacion.filas_a_mostrar;

  let indiceFila = 0;
  let filaActual = inicializarSimulacion({
    config,
    eventos,
    clientesRegistrados,
    todosLosServicios,
    plantillaFilaBase: plantillaFila,
    mapaAbreviaciones,
  });

  if (
    indiceFila >= filaInicioDisplay &&
    filasParaDisplay.length < filasAMostrarCount
  ) {
    filasParaDisplay.push(filaActual);
  }

  let filaPrevia = filaActual;
  let ultimaFilaCorte = null;
  indiceFila += 1;

  while (true) {
    if (indiceFila > SAFEGUARD_MAX_ITERATIONS) {
      console.warn(
        'Simulación detenida: Se alcanzó el límite de seguridad de iteraciones.'
      );
      ultimaFilaCorte = filaActual;
      break;
    }

    const evento = encontrarProximoEvento({ eventos });
    if (!evento) {
      ultimaFilaCorte = filaActual;
      break;
    }

    if (simularPorTiempo && evento.hora > horasASimular) {
      ultimaFilaCorte = filaPrevia;
      break;
    }

    if (!simularPorTiempo && indiceFila >= cantidadDeFilasObjetivo) {
      ultimaFilaCorte = filaActual;
      break;
    }

    filaActual = clonarEstado(filaPrevia);
    setNullsFila(filaActual, evento.hora, todosLosServicios);
    filaActual.simulacion = indiceFila;
    filaActual.evento = evento.nombre;
    filaActual.reloj = evento.hora;

    acumularTiemposOcupacion(filaActual, filaPrevia, todosLosServicios);

    procesarEvento({
      evento,
      filaActual,
      eventos,
      colas,
      config,
      clientesRegistrados,
      mapaAbreviaciones,
    });

    if (
      indiceFila >= filaInicioDisplay &&
      filasParaDisplay.length < filasAMostrarCount
    ) {
      filasParaDisplay.push(filaActual);
    }

    filaPrevia = filaActual;
    indiceFila += 1;
  }

  if (ultimaFilaCorte === null) {
    ultimaFilaCorte = filaActual;
  }

  filasParaDisplay.push(ultimaFilaCorte);

  const metricas = generarMetricas(ultimaFilaCorte, todosLosServicios, config);

  return {
    cabeceras: plantillaCabeceras,
    filas: filasParaDisplay,
    metricas,
  };
};
