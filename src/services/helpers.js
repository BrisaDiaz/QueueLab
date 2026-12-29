/**
 * Utilidades del motor de simulación de eventos discretos:
 * gestión de cola de eventos, selección aleatoria por porcentajes,
 * resolución de compatibilidad y tiempos de atención/suplencia,
 * construcción dinámica de cabeceras y cálculo de métricas finales.
 */
import { generarAbreviaturaServicio } from '../utils/serviceUiConfig.js';
import {
  generarAleatorio,
  generarTiempoContinuo,
} from './generadores.js';

const PRIORIDAD_TIPO_EVENTO = {
  abandono_cliente: 1,
  disconformidad_cliente: 2,
  fin_atencion: 3,
  fin_atencion_polivalente: 3,
  fin_traslado_polivalente: 4,
  fin_interrupcion: 5,
  inicio_interrupcion: 6,
  llegada_cliente: 7,
};

/** Calcula el porcentaje seguro a/b * 100. */
export const calcularPorcentaje = (parte, total) => {
  if (!total || total <= 0) return 0;
  return (parte / total) * 100;
};

/** Calcula el promedio seguro a/b. */
export const calcularPromedio = (acumulado, cantidad) => {
  if (!cantidad || cantidad <= 0) return 0;
  return acumulado / cantidad;
};

/**
 * Inserta o registra un evento en la agenda de eventos activos.
 * @returns {object} El evento creado con su `id`.
 */
export const programarEvento = (agenda, evento) => {
  agenda.seq += 1;
  const nuevo = {
    id: `ev_${agenda.seq}`,
    cancelado: false,
    ...evento,
  };
  agenda.lista.push(nuevo);
  return nuevo;
};

/** Cancela un evento por su referencia directa. */
export const cancelarEvento = (evento) => {
  if (evento) {
    evento.cancelado = true;
  }
};

/**
 * Extrae el próximo evento activo más cercano en el tiempo,
 * aplicando desempate determinístico por prioridad de tipo de evento.
 */
export const extraerProximoEvento = (agenda) => {
  let mejorIdx = -1;
  let mejorEv = null;

  for (let i = 0; i < agenda.lista.length; i += 1) {
    const ev = agenda.lista[i];
    if (ev.cancelado) continue;

    if (!mejorEv || ev.hora < mejorEv.hora) {
      mejorEv = ev;
      mejorIdx = i;
    } else if (ev.hora === mejorEv.hora) {
      const pEv = PRIORIDAD_TIPO_EVENTO[ev.tipo] ?? 99;
      const pMejor = PRIORIDAD_TIPO_EVENTO[mejorEv.tipo] ?? 99;
      if (pEv < pMejor) {
        mejorEv = ev;
        mejorIdx = i;
      }
    }
  }

  if (mejorIdx === -1) {
    agenda.lista = [];
    return null;
  }

  agenda.lista.splice(mejorIdx, 1);
  // Purgar eventos cancelados periódicamente para no crecer en memoria
  if (agenda.lista.length > 64) {
    agenda.lista = agenda.lista.filter((e) => !e.cancelado);
  }
  return mejorEv;
};

/**
 * Selecciona un elemento proporcionalmente según un campo de porcentaje (0-100).
 */
export const seleccionarPorPorcentaje = (
  items,
  campoPct = 'porcentaje',
  rnd = generarAleatorio()
) => {
  if (!Array.isArray(items) || items.length === 0) return null;
  const total = items.reduce((acc, it) => acc + (Number(it[campoPct]) || 0), 0);
  if (total <= 0) return items[0];

  const objetivo = rnd * total;
  let acumulado = 0;
  for (let i = 0; i < items.length; i += 1) {
    acumulado += Number(items[i][campoPct]) || 0;
    if (objetivo <= acumulado || i === items.length - 1) {
      return items[i];
    }
  }
  return items[items.length - 1];
};

/**
 * Sortea la duración de una interrupción según su configuración
 * ('constante', 'aleatoria', 'probabilistica' o 'permanente').
 */
export const sortearDuracionInterrupcion = (interrupcion) => {
  if (interrupcion.duracion_tipo === 'permanente') {
    return { valor: Infinity, rnd: null };
  }
  if (interrupcion.duracion_tipo === 'probabilistica') {
    const tramos = interrupcion.duracion_probabilidades || [];
    const rnd = generarAleatorio();
    const elegido = seleccionarPorPorcentaje(tramos, 'probabilidad', rnd);
    if (!elegido) return { valor: 0.25, rnd };
    const { value } = generarTiempoContinuo(elegido.dist);
    return { valor: value, rnd };
  }
  const { value, rnd } = generarTiempoContinuo(interrupcion.duracion_dist);
  return { valor: value, rnd };
};

/**
 * Verifica si un servidor dedicado puede atender una combinación `(colaId, tipoSolicitudId)`
 * en `servicioRuntime`, contemplando tanto su configuración regular como suplencias activas.
 */
export const servidorDedicadoPuedeAtender = (
  srvRuntime,
  servicioId,
  colaId,
  tipoSolicitudId
) => {
  // Caso 1: Servicio propio del servidor dedicado
  if (srvRuntime.servicioId === servicioId) {
    const colasPermitidas = srvRuntime.capacidadColasHabilitada
      ? srvRuntime.colasAsignadasIds
      : null;
    if (colasPermitidas && !colasPermitidas.has(colaId)) {
      return false;
    }
    if (
      tipoSolicitudId &&
      srvRuntime.tiposSolicitudRequeridos &&
      !srvRuntime.tiposSolicitudIds.has(tipoSolicitudId)
    ) {
      return false;
    }
    return true;
  }

  // Caso 2: El servidor actúa temporalmente como Suplente en otro servicio
  return srvRuntime.suplenciasActivas.some(
    (sup) => sup.servicioId === servicioId
  );
};

/**
 * Verifica si un servidor polivalente cubre `(colaId, tipoSolicitudId)` en un servicio dado.
 */
export const polivalentePuedeAtender = (
  polRuntime,
  servicioId,
  colaId,
  tipoSolicitudId
) => {
  if (polRuntime.serviciosAusentes.has(servicioId)) return false;
  const asig = polRuntime.asignacionesPorServicio[servicioId];
  if (!asig) return false;

  if (!asig.colasIds.has(colaId)) {
    return false;
  }
  if (tipoSolicitudId && !asig.tiposSolicitudIds.has(tipoSolicitudId)) {
    return false;
  }
  return true;
};

/**
 * Resuelve la distribución de atención aplicando la regla §1 (Final):
 * - Si el servidor es dedicado propio o polivalente con asignación para ese tipo de solicitud,
 *   usa su propia distribución.
 * - Si actúa como suplente (incluyendo cobertura heterogénea o desde otro servicio) y NO tiene
 *   distribución configurada para esa solicitud, hereda la distribución del servidor afectado.
 */
export const resolverDistribucionAtencion = (
  recursoRuntime,
  servicioRuntime,
  tipoSolicitudId,
  servidoresPorId
) => {
  // Servidor polivalente
  if (recursoRuntime.esPolivalente) {
    const asig = recursoRuntime.asignacionesPorServicio[servicioRuntime.id];
    if (asig) {
      const tieneSolConfigurada =
        !tipoSolicitudId || asig.tiposSolicitudIds.has(tipoSolicitudId);

      if (tieneSolConfigurada) {
        if (
          asig.usar_tiempo_por_solicitud &&
          tipoSolicitudId &&
          asig.tiempos_por_solicitud?.[tipoSolicitudId]
        ) {
          return asig.tiempos_por_solicitud[tipoSolicitudId];
        }
        return asig.distribucion_atencion;
      }
    }
    // Polivalente actuando como suplente fuera de sus asignaciones -> heredar afectado
    const sup = recursoRuntime.suplenciasActivas?.find(
      (s) => s.servicioId === servicioRuntime.id
    );
    const afectado = sup ? servidoresPorId[sup.afectadoId] : null;
    if (afectado) {
      return resolverDistribucionParaAfectado(
        afectado,
        servicioRuntime,
        tipoSolicitudId
      );
    }
    return servicioRuntime.distribucionDefault;
  }

  // Servidor dedicado propio cubre la solicitud normalmente
  if (recursoRuntime.servicioId === servicioRuntime.id) {
    const tieneSolPropia =
      !tipoSolicitudId ||
      !recursoRuntime.tiposSolicitudRequeridos ||
      recursoRuntime.tiposSolicitudIds.has(tipoSolicitudId);

    if (tieneSolPropia) {
      return resolverDistribucionParaAfectado(
        recursoRuntime,
        servicioRuntime,
        tipoSolicitudId
      );
    }
  }

  // Suplente cubriendo solicitud o cola ajena -> heredar afectado
  const sup = recursoRuntime.suplenciasActivas?.find(
    (s) => s.servicioId === servicioRuntime.id
  );
  const afectado = sup ? servidoresPorId[sup.afectadoId] : null;
  if (afectado) {
    return resolverDistribucionParaAfectado(
      afectado,
      servicioRuntime,
      tipoSolicitudId
    );
  }

  return servicioRuntime.distribucionDefault;
};

const resolverDistribucionParaAfectado = (
  srvRuntime,
  servicioRuntime,
  tipoSolicitudId
) => {
  if (
    srvRuntime.usarTiempoPorSolicitud &&
    tipoSolicitudId &&
    srvRuntime.tiemposPorSolicitud?.[tipoSolicitudId]
  ) {
    return srvRuntime.tiemposPorSolicitud[tipoSolicitudId];
  }
  return srvRuntime.distribucionAtencion || servicioRuntime.distribucionDefault;
};

/**
 * Busca en las colas de un servicio (ordenadas por prioridad ascendente)
 * el primer cliente compatible según disciplina FIFO o LIFO, evitando bloqueo
 * Head-of-Line (regla §4).
 */
export const extraerClienteCompatible = (
  servicioRuntime,
  recursoRuntime,
  permitirComoSuplente = false
) => {
  const colasOrdenadas = servicioRuntime.colasOrdenadas;
  for (let cIdx = 0; cIdx < colasOrdenadas.length; cIdx += 1) {
    const cola = colasOrdenadas[cIdx];
    if (cola.clientes.length === 0) continue;

    const esLifo = cola.disciplina === 'LIFO';
    const inicio = esLifo ? cola.clientes.length - 1 : 0;
    const paso = esLifo ? -1 : 1;

    for (
      let i = inicio;
      esLifo ? i >= 0 : i < cola.clientes.length;
      i += paso
    ) {
      const cliente = cola.clientes[i];
      let compatible = false;

      if (recursoRuntime.esPolivalente) {
        compatible = polivalentePuedeAtender(
          recursoRuntime,
          servicioRuntime.id,
          cola.id,
          cliente.tipoSolicitudId
        );
        if (!compatible && permitirComoSuplente) {
          compatible = recursoRuntime.suplenciasActivas.some(
            (s) => s.servicioId === servicioRuntime.id
          );
        }
      } else {
        compatible = servidorDedicadoPuedeAtender(
          recursoRuntime,
          servicioRuntime.id,
          cola.id,
          cliente.tipoSolicitudId
        );
      }

      if (compatible) {
        cola.clientes.splice(i, 1);
        return { cliente, cola };
      }
    }
  }
  return null;
};

// ============================================================================
// Cabeceras dinámicas del Vector de Estado
// ============================================================================

const crearColumna = (titulo, key, rowSpan = 1, extra = {}) => ({
  title: titulo,
  key,
  rowSpan,
  ...extra,
});

const crearGrupoCabecera = (titulo, key, subheaders, extra = {}) => ({
  title: titulo,
  key,
  subheaders,
  ...extra,
});

/**
 * Genera la estructura jerárquica de cabeceras para `VectorEstadoView`
 * a partir de los servicios configurados y servidores polivalentes activos.
 */
export const generarPlantillaCabeceras = (config) => {
  const cabeceras = [
    crearColumna('Simulación', 'simulacion', 3),
    crearColumna('Evento', 'evento', 3),
    crearColumna('Reloj (h)', 'reloj', 3),
  ];

  (config.servicios || []).forEach((servicio) => {
    const srvCols = [];
    if (servicio.llegadas?.distribucion !== 'ninguna') {
      srvCols.push(
        crearGrupoCabecera('Llegadas', 'llegadas', [
          crearColumna('RND', 'rnd'),
          crearColumna('T. entre lleg.', 'tiempo_entre_llegada'),
          crearColumna('Próx. llegada', 'proxima_llegada'),
        ])
      );
    }

    const colasCols = servicio.colas.map((cola) =>
      crearColumna(cola.nombre, `cola_${cola.id}`)
    );
    if (servicio.colas.length > 1) {
      colasCols.push(
        crearColumna('RND', 'rnd_cola'),
        crearColumna('Cola asig.', 'cola_destino')
      );
    }
    srvCols.push(crearGrupoCabecera('Colas', 'colas', colasCols));

    if (
      servicio.tipos_solicitud_habilitado &&
      servicio.tipos_solicitud?.length > 0
    ) {
      srvCols.push(
        crearGrupoCabecera('Solicitud', 'solicitud', [
          crearColumna('RND', 'rnd_solicitud'),
          crearColumna('Tipo', 'tipo_solicitud'),
        ])
      );
    }

    const dedicados =
      servicio.servidores.modo === 'heterogeneo'
        ? servicio.servidores.heterogeneos.map((h, i) => ({
            id: h.id,
            nombre: h.nombre || `Srv ${i + 1}`,
          }))
        : Array.from(
            {
              length: Math.max(
                0,
                Number.isFinite(parseInt(servicio.servidores.cantidad, 10))
                  ? parseInt(servicio.servidores.cantidad, 10)
                  : 0
              ),
            },
            (_, i) => ({
              id: `${servicio.id}::srv_${i + 1}`,
              nombre: `Srv ${i + 1}`,
            })
          );

    if (dedicados.length > 0) {
      const estadoServidoresCols = dedicados.map((s) =>
        crearGrupoCabecera(s.nombre, `grp_srv_${s.id}`, [
          crearColumna('Est.', `srv_${s.id}_estado`),
          crearColumna('RND', `srv_${s.id}_rnd`),
          crearColumna('T. atención', `srv_${s.id}_tiempo_atencion`),
          crearColumna('Fin', `srv_${s.id}_fin`),
          crearColumna('T. remanente', `srv_${s.id}_tiempo_remanente`),
        ])
      );
      srvCols.push(
        crearGrupoCabecera('Servidores', 'servidores', estadoServidoresCols)
      );
    }

    const tieneAbandono = servicio.colas.some((c) => c.abandono_habilitado);
    if (tieneAbandono) {
      srvCols.push(
        crearGrupoCabecera('Abandono', 'abandono', [
          crearColumna('RND', 'rnd_abandono'),
          crearColumna('T. ab.', 'tiempo_abandono'),
        ])
      );
    }

    const tieneDisconformidad = servicio.colas.some(
      (c) => c.tiempo_disconformidad_habilitado
    );
    if (tieneDisconformidad) {
      srvCols.push(
        crearGrupoCabecera('Disconformidad', 'disconformidad', [
          crearColumna('RND', 'rnd_disconformidad'),
          crearColumna('T. dis.', 'tiempo_disconformidad'),
        ])
      );
    }

    if (servicio.interrupciones?.length > 0) {
      srvCols.push(
        crearGrupoCabecera('Interrupciones', 'interrupciones', [
          crearColumna('RND Dur.', 'rnd_int_duracion'),
          crearColumna('Duración', 'int_duracion'),
          crearColumna('RND Próx.', 'rnd_int_proxima'),
          crearColumna('Próx.', 'int_proxima'),
        ])
      );
    }

    const metricsCols = [
      crearColumna('Atendidos', 'atendidos'),
      crearColumna('Abandonos', 'abandonos'),
      crearColumna('Rechazados', 'rechazados'),
      crearColumna('Disconformes', 'clientes_disconformes', 1, {
        esColumnaDisconformidad: true,
      }),
    ];
    if (servicio.servicios_subsiguientes?.length > 0) {
      metricsCols.push(
        crearColumna('RND Der.', 'rnd_derivacion'),
        crearColumna('Derivación', 'ultima_derivacion')
      );
    }
    srvCols.push(crearGrupoCabecera('Contadores', 'contadores', metricsCols));

    cabeceras.push(
      crearGrupoCabecera(servicio.nombre, servicio.id, srvCols, {
        abreviatura: generarAbreviaturaServicio(servicio.nombre),
        servicioKey: servicio.key,
      })
    );
  });

  if (config.servidores_polivalentes?.length > 0) {
    const polCols = config.servidores_polivalentes.map((pol) => {
      const sub = [
        crearColumna('Est.', `pol_${pol.id}_estado`),
        crearColumna('Srv.', `pol_${pol.id}_servicio`),
        crearColumna('RND', `pol_${pol.id}_rnd`),
        crearColumna('T. atención', `pol_${pol.id}_tiempo_atencion`),
        crearColumna('Fin', `pol_${pol.id}_fin`),
        crearColumna('T. remanente', `pol_${pol.id}_tiempo_remanente`),
      ];
      if (pol.tiempo_traslado_habilitado) {
        sub.push(
          crearColumna('RND Trasl.', `pol_${pol.id}_rnd_traslado`),
          crearColumna('T. trasl.', `pol_${pol.id}_tiempo_traslado`)
        );
      }
      if (pol.interrupciones?.length > 0) {
        sub.push(
          crearColumna('RND Int.', `pol_${pol.id}_rnd_int_duracion`),
          crearColumna('Dur. Int.', `pol_${pol.id}_int_duracion`)
        );
      }
      return crearGrupoCabecera(pol.nombre, `grp_pol_${pol.id}`, sub);
    });
    cabeceras.push(
      crearGrupoCabecera('Servidores Polivalentes', 'polivalentes', polCols, {
        esGrupoPolivalente: true,
      })
    );
  }

  if (config.interrupciones_globales?.length > 0) {
    cabeceras.push(
      crearGrupoCabecera(
        'Interrup. Globales',
        'interrupciones_globales',
        [
          crearColumna('RND Dur.', 'rnd_int_duracion'),
          crearColumna('Duración', 'int_duracion'),
          crearColumna('RND Próx.', 'rnd_int_proxima'),
          crearColumna('Próx.', 'int_proxima'),
        ],
        { esGrupoInterrupcionesGlobales: true }
      )
    );
  }

  return cabeceras;
};

/**
 * Construye una instantánea plana de una fila del vector de estado lista para renderizar.
 */
export const capturarInstantaneaFila = ({
  indiceFila,
  eventoNombre,
  reloj,
  serviciosRuntime,
  polivalentesRuntime,
  llegadaActualPorServicio,
  colaActualPorServicio,
  solicitudActualPorServicio,
  atencionActualPorServidor,
  trasladoActualPorPolivalente,
  abandonoActualPorServicio,
  disconformidadActualPorServicio,
  derivacionActualPorServicio,
  interrupcionActualPorServicio,
  interrupcionActualPorPolivalente,
  interrupcionGlobalActual,
}) => {
  const fila = {
    simulacion: indiceFila,
    evento: eventoNombre,
    reloj,
  };

  serviciosRuntime.forEach((srv) => {
    const lleg = llegadaActualPorServicio?.[srv.id];
    const colDraw = colaActualPorServicio?.[srv.id];
    const sol = solicitudActualPorServicio?.[srv.id];
    const ab = abandonoActualPorServicio?.[srv.id];
    const dis = disconformidadActualPorServicio?.[srv.id];
    const der = derivacionActualPorServicio?.[srv.id];
    const intSrv = interrupcionActualPorServicio?.[srv.id];
    const bloqueServicio = {
      rnd: lleg?.rnd ?? null,
      tiempo_entre_llegada: lleg?.tiempo ?? null,
      proxima_llegada: srv.proximaLlegadaHora ?? null,
      rnd_cola: colDraw?.rnd ?? null,
      cola_destino: colDraw?.nombre ?? null,
      rnd_solicitud: sol?.rnd ?? null,
      tipo_solicitud: sol?.nombre ?? null,
      rnd_abandono: ab?.rnd ?? null,
      tiempo_abandono: ab?.tiempo ?? null,
      rnd_disconformidad: dis?.rnd ?? null,
      tiempo_disconformidad: dis?.tiempo ?? null,
      rnd_int_duracion: intSrv?.rndDur ?? null,
      int_duracion: intSrv?.duracion ?? null,
      rnd_int_proxima: intSrv?.rndProx ?? null,
      int_proxima: intSrv?.proxima ?? null,
      atendidos: srv.atendidos,
      abandonos: srv.abandonos,
      rechazados: srv.rechazadosLocales + srv.rechazadosGlobales,
      clientes_disconformes: srv.disconformes,
      rnd_derivacion: der?.rnd ?? null,
      ultima_derivacion: der?.destino ?? null,
    };

    srv.colasOrdenadas.forEach((c) => {
      bloqueServicio[`cola_${c.id}`] = c.clientes.length;
    });

    srv.servidoresDedicados.forEach((d) => {
      let etiquetaEstado = d.estado;
      if (d.estado === 'ocupado' && d.suplenciasActivas.some((s) => s.servicioId !== d.servicioId)) {
        etiquetaEstado = 'supliendo';
      } else if (d.onHoldStack.length > 0 && d.estado === 'ocupado') {
        etiquetaEstado = `ocupado (hold:${d.onHoldStack.length})`;
      }
      const atInfo = atencionActualPorServidor?.[d.id];
      const topHold =
        d.onHoldStack.length > 0
          ? d.onHoldStack[d.onHoldStack.length - 1]
          : null;
      bloqueServicio[`srv_${d.id}_estado`] = etiquetaEstado;
      bloqueServicio[`srv_${d.id}_rnd`] = atInfo?.rnd ?? null;
      bloqueServicio[`srv_${d.id}_tiempo_atencion`] = atInfo?.tiempo ?? null;
      bloqueServicio[`srv_${d.id}_fin`] = d.finEventoHora ?? null;
      bloqueServicio[`srv_${d.id}_tiempo_remanente`] =
        topHold?.tiempoRemanente ?? null;
    });

    fila[srv.id] = bloqueServicio;
  });

  if (polivalentesRuntime.length > 0) {
    const bloquePol = {};
    polivalentesRuntime.forEach((pol) => {
      const atInfo = atencionActualPorServidor?.[pol.id];
      const trInfo = trasladoActualPorPolivalente?.[pol.id];
      const intPol = interrupcionActualPorPolivalente?.[pol.id];
      const topHold =
        pol.onHoldStack.length > 0
          ? pol.onHoldStack[pol.onHoldStack.length - 1]
          : null;
      bloquePol[`pol_${pol.id}_estado`] = pol.estado;
      bloquePol[`pol_${pol.id}_servicio`] = pol.servicioActualNombre || '-';
      bloquePol[`pol_${pol.id}_rnd`] = atInfo?.rnd ?? null;
      bloquePol[`pol_${pol.id}_tiempo_atencion`] = atInfo?.tiempo ?? null;
      bloquePol[`pol_${pol.id}_fin`] = pol.finEventoHora ?? null;
      bloquePol[`pol_${pol.id}_tiempo_remanente`] =
        topHold?.tiempoRemanente ?? null;
      bloquePol[`pol_${pol.id}_rnd_traslado`] = trInfo?.rnd ?? null;
      bloquePol[`pol_${pol.id}_tiempo_traslado`] = trInfo?.tiempo ?? null;
      bloquePol[`pol_${pol.id}_rnd_int_duracion`] = intPol?.rndDur ?? null;
      bloquePol[`pol_${pol.id}_int_duracion`] = intPol?.duracion ?? null;
    });
    fila.polivalentes = bloquePol;
  }

  fila.interrupciones_globales = {
    rnd_int_duracion: interrupcionGlobalActual?.rndDur ?? null,
    int_duracion: interrupcionGlobalActual?.duracion ?? null,
    rnd_int_proxima: interrupcionGlobalActual?.rndProx ?? null,
    int_proxima: interrupcionGlobalActual?.proxima ?? null,
  };

  return fila;
};

// ============================================================================
// Generación de Métricas Finales (Sin Análisis Comparativos / What-If)
// ============================================================================

const actualizarMaximo = (maximos, clave, valor, servicio) => {
  if (valor > maximos[clave].valor) {
    maximos[clave] = {
      valor,
      servicioId: servicio.id,
      servicioNombre: servicio.nombre,
    };
  }
};

const actualizarMinimo = (minimos, clave, valor, servicio) => {
  if (valor < minimos[clave].valor) {
    minimos[clave] = {
      valor,
      servicioId: servicio.id,
      servicioNombre: servicio.nombre,
    };
  }
};

/**
 * Consolida todas las métricas finales por servicio, cola, servidor,
 * tipo de solicitud y servidor polivalente.
 */
export const generarMetricasFinales = ({
  relojFinal,
  serviciosRuntime,
  polivalentesRuntime,
  rechazadosCapacidadGlobal,
  capacidadGlobalSistema,
}) => {
  const tiempoTotal = relojFinal > 0 ? relojFinal : 1;

  const metricas = {
    tiempo_simulacion: relojFinal,
    capacidad_global: capacidadGlobalSistema,
    rechazados_capacidad_global: rechazadosCapacidadGlobal,
    servicios: {},
    servidores_polivalentes: [],
    valores_maximos: {
      tiempo_de_espera: { valor: 0, servicioId: null, servicioNombre: null },
      clientes_atendidos: { valor: 0, servicioId: null, servicioNombre: null },
      clientes_no_atendidos: {
        valor: 0,
        servicioId: null,
        servicioNombre: null,
      },
      abandonos: {
        valor: 0,
        servicioId: null,
        servicioNombre: null,
      },
      rechazos: {
        valor: 0,
        servicioId: null,
        servicioNombre: null,
      },
      porcentaje_de_ocupacion: {
        valor: 0,
        servicioId: null,
        servicioNombre: null,
      },
      maxima_cola: { valor: 0, servicioId: null, servicioNombre: null },
      clientes_disconformes: {
        valor: 0,
        servicioId: null,
        servicioNombre: null,
      },
    },
    valores_minimos: {
      porcentaje_de_ocupacion: {
        valor: Infinity,
        servicioId: null,
        servicioNombre: null,
      },
    },
  };

  serviciosRuntime.forEach((srv) => {
    const horaCorteEspera = srv.instanteInterrupcionPermanente ?? relojFinal;
    const colasMetricas = srv.colasOriginales.map((cola) => {
      const esperaRestante = cola.clientes.reduce(
        (acc, cl) => acc + Math.max(0, horaCorteEspera - cl.horaIngresoCola),
        0
      );
      const totalQueEsperaron = cola.ingresosACola + cola.atendidosDirectos;
      const esperaTotal = cola.esperaAcumulada + esperaRestante;

      return {
        id: cola.id,
        nombre: cola.nombre,
        prioridad: cola.prioridad,
        disciplina: cola.disciplina,
        clientes_atendidos: cola.atendidos,
        clientes_en_cola_final: cola.clientes.length,
        abandonos: cola.abandonos,
        rechazados: cola.rechazados,
        clientes_disconformes: cola.disconformes,
        longitud_maxima: cola.longitudMaxima,
        tiempo_promedio_de_espera: calcularPromedio(
          esperaTotal,
          Math.max(1, cola.atendidos + cola.abandonos + cola.clientes.length, totalQueEsperaron)
        ),
      };
    });

    let sumaOcupacionServidores = 0;
    const servidoresMetricas = srv.servidoresDedicados.map((d) => {
      const tienePerm = d.instanteInterrupcionPermanente !== null;
      const ventanaEfectiva = tienePerm
        ? Math.max(d.instanteInterrupcionPermanente, 1e-9)
        : tiempoTotal;
      const pctOcup = Math.min(
        100,
        calcularPorcentaje(d.tiempoOcupado, ventanaEfectiva)
      );
      sumaOcupacionServidores += pctOcup;
      return {
        id: d.id,
        nombre: d.nombre,
        tiempo_ocupado: d.tiempoOcupado,
        tiempo_interrumpido: d.tiempoInterrumpido,
        tiempo_ocioso: d.tiempoOcioso,
        ventana_efectiva: ventanaEfectiva,
        tiene_interrupcion_permanente: tienePerm,
        instante_interrupcion_permanente: d.instanteInterrupcionPermanente,
        porcentaje_ocupacion: pctOcup,
        clientes_atendidos: d.clientesAtendidos,
      };
    });

    const ocupacionPromedioSrv =
      servidoresMetricas.length > 0
        ? sumaOcupacionServidores / servidoresMetricas.length
        : 0;

    const clientesEnColaFinal = srv.colasOriginales.reduce(
      (acc, c) => acc + c.clientes.length,
      0
    );
    const esperaAcumuladaTotal = srv.colasOriginales.reduce(
      (acc, c) =>
        acc +
        c.esperaAcumulada +
        c.clientes.reduce(
          (s, cl) => s + Math.max(0, horaCorteEspera - cl.horaIngresoCola),
          0
        ),
      0
    );
    const baseEspera =
      srv.atendidos + srv.abandonos + clientesEnColaFinal;
    const tiempoPromedioEsperaSrv = calcularPromedio(
      esperaAcumuladaTotal,
      baseEspera
    );
    const maximaColaSrv = Math.max(
      0,
      ...srv.colasOriginales.map((c) => c.longitudMaxima)
    );
    const totalRechazadosSrv = srv.rechazadosLocales + srv.rechazadosGlobales;

    const tiposSolicitudMetricas = Object.values(srv.estadisticasPorSolicitud).map(
      (st) => ({
        id: st.id,
        nombre: st.nombre,
        clientes_atendidos: st.atendidos,
        tiempo_promedio_atencion: calcularPromedio(
          st.tiempoAtencionAcumulado,
          st.atendidos
        ),
      })
    );

    const resumenServicio = {
      id: srv.id,
      nombre: srv.nombre,
      key: srv.key,
      icon: srv.icon,
      tiene_llegadas_directas: srv.tieneLlegadasDirectas,
      porcentaje_de_ocupacion: ocupacionPromedioSrv,
      tiempo_promedio_de_espera: tiempoPromedioEsperaSrv,
      clientes_atendidos: srv.atendidos,
      clientes_en_cola_final: clientesEnColaFinal,
      abandonos: srv.abandonos,
      rechazados: totalRechazadosSrv,
      clientes_disconformes: srv.disconformes,
      porcentaje_disconformes: calcularPorcentaje(
        srv.disconformes,
        Math.max(1, srv.atendidos + clientesEnColaFinal)
      ),
      maxima_cola: maximaColaSrv,
      colas: colasMetricas,
      servidores: servidoresMetricas,
      tipos_solicitud: tiposSolicitudMetricas,
    };

    metricas.servicios[srv.id] = resumenServicio;

    actualizarMaximo(
      metricas.valores_maximos,
      'tiempo_de_espera',
      tiempoPromedioEsperaSrv,
      srv
    );
    actualizarMaximo(
      metricas.valores_maximos,
      'clientes_atendidos',
      srv.atendidos,
      srv
    );
     actualizarMaximo(
       metricas.valores_maximos,
       'abandonos',
       srv.abandonos,
       srv,
     );
     actualizarMaximo(
       metricas.valores_maximos,
       'rechazos',
       totalRechazadosSrv,
       srv,
     );
    actualizarMaximo(
      metricas.valores_maximos,
      'porcentaje_de_ocupacion',
      ocupacionPromedioSrv,
      srv
    );
    actualizarMinimo(
      metricas.valores_minimos,
      'porcentaje_de_ocupacion',
      ocupacionPromedioSrv,
      srv,
    );
    actualizarMaximo(
      metricas.valores_maximos,
      'maxima_cola',
      maximaColaSrv,
      srv
    );
    actualizarMaximo(
      metricas.valores_maximos,
      'clientes_disconformes',
      srv.disconformes,
      srv
    );
  });

  metricas.servidores_polivalentes = polivalentesRuntime.map((pol) => {
    const tienePerm = pol.instanteInterrupcionPermanente !== null;
    const baseTiempo = tienePerm
      ? Math.max(pol.instanteInterrupcionPermanente, 1e-9)
      : Math.max(
          tiempoTotal,
          pol.tiempoOcioso +
            pol.tiempoOcupado +
            pol.tiempoEnTransito +
            pol.tiempoInterrumpido,
        );

    const tiempoPorServicio = Object.entries(pol.tiempoPorServicio || {}).map(
      ([servicioId, tiempo]) => ({
        servicio_id: servicioId,
        servicio_nombre: metricas.servicios[servicioId]?.nombre || servicioId,
        tiempo,
        porcentaje_ocupado: calcularPorcentaje(tiempo, pol.tiempoOcupado),
        porcentaje_ventana: Math.min(
          100,
          calcularPorcentaje(tiempo, baseTiempo),
        ),
      }),
    );

    return {
      id: pol.id,
      nombre: pol.nombre,
      tiempo_ocioso: pol.tiempoOcioso,
      tiempo_ocupado: pol.tiempoOcupado,
      tiempo_en_transito: pol.tiempoEnTransito,
      tiempo_interrumpido: pol.tiempoInterrumpido,
      ventana_efectiva: baseTiempo,
      tiene_interrupcion_permanente: tienePerm,
      instante_interrupcion_permanente: pol.instanteInterrupcionPermanente,
      porcentaje_ocioso: Math.min(
        100,
        calcularPorcentaje(pol.tiempoOcioso, baseTiempo),
      ),
      porcentaje_ocupado: Math.min(
        100,
        calcularPorcentaje(pol.tiempoOcupado, baseTiempo),
      ),
      porcentaje_en_transito: Math.min(
        100,
        calcularPorcentaje(pol.tiempoEnTransito, baseTiempo),
      ),
      porcentaje_interrumpido: Math.min(
        100,
        calcularPorcentaje(pol.tiempoInterrumpido, baseTiempo),
      ),
      clientes_atendidos: pol.clientesAtendidos,
      tiempo_por_servicio: tiempoPorServicio,
      traslados_realizados: pol.trasladosRealizados,
    };
  });

  return metricas;
};
