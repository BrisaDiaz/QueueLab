/**
 * Motor unificado de simulación de eventos discretos de QueueLab.
 * Ejecuta una única corrida sobre todos los servicios configurados en horas,
 * soportando múltiples colas, prioridad preemptiva (On-hold), bloqueo HoL por
 * tipo de solicitud, servidores heterogéneos y polivalentes (en_transito + interrupciones
 * parciales), interrupciones locales/globales con contingencia/suplencia,
 * capacidad global, servicios sin llegadas directas, abandono y disconformidad.
 */
import { MIN_TIEMPO_POSITIVO } from '../utils/distributions.js';
import {
  generarAleatorio,
  generarTiempoContinuo,
} from './generadores.js';
import {
  cancelarEvento,
  capturarInstantaneaFila,
  extraerClienteCompatible,
  extraerProximoEvento,
  generarMetricasFinales,
  generarPlantillaCabeceras,
  polivalentePuedeAtender,
  programarEvento,
  resolverDistribucionAtencion,
  seleccionarPorPorcentaje,
  servidorDedicadoPuedeAtender,
  sortearDuracionInterrupcion,
} from './helpers.js';

const SAFEGUARD_MAX_ITERATIONS = 200000;

const construirMundoSimulacion = (config) => {
  const agenda = { seq: 0, lista: [] };
  const serviciosPorId = {};
  const servidoresPorId = {};
  let clienteSeq = 0;

  const serviciosRuntime = (config.servicios || []).map((srvDef) => {
    const colasOriginales = (srvDef.colas || []).map((c) => ({
      ...c,
      clientes: [],
      atendidos: 0,
      ingresosACola: 0,
      atendidosDirectos: 0,
      abandonos: 0,
      rechazados: 0,
      disconformes: 0,
      longitudMaxima: 0,
      esperaAcumulada: 0,
      esperaMinima: Infinity,
      esperaMaxima: 0,
    }));

    const colasPorId = {};
    colasOriginales.forEach((c) => {
      colasPorId[c.id] = c;
    });
    const colasOrdenadas = [...colasOriginales].sort(
      (a, b) => a.prioridad - b.prioridad
    );

    const distribucionDefault = srvDef.servidores?.distribucion_atencion || {
      distribucion: 'exponencial',
      params: { media: 0.1 },
    };

    const dedicados =
      srvDef.servidores?.modo === 'heterogeneo'
        ? (srvDef.servidores.heterogeneos || []).map((h) => ({
            id: h.id,
            nombre: h.nombre,
            servicioId: srvDef.id,
            esPolivalente: false,
            esHeterogeneo: true,
            estado: 'libre',
            clienteActual: null,
            finEventoHora: null,
            eventoFinAtencion: null,
            onHoldStack: [],
            bloqueos: new Set(),
            bloqueosPendientes: [],
            suplenciasActivas: [],
            capacidadColasHabilitada: Boolean(h.capacidad_colas_habilitada),
            colasAsignadasIds: new Set(h.colas_asignadas_ids || []),
            tiposSolicitudRequeridos: Boolean(srvDef.tipos_solicitud_habilitado),
            tiposSolicitudIds: new Set(h.tipos_solicitud_habilitados_ids || []),
            usarTiempoPorSolicitud: Boolean(h.usar_tiempo_por_solicitud),
            tiemposPorSolicitud: h.tiempos_por_solicitud || {},
            distribucionAtencion: h.distribucion_atencion || distribucionDefault,
            tiempoOcupado: 0,
            tiempoOcioso: 0,
            tiempoInterrumpido: 0,
            clientesAtendidos: 0,
            instanteInterrupcionPermanente: null,
          }))
        : Array.from(
            {
              length: Math.max(
                0,
                Number.isFinite(parseInt(srvDef.servidores?.cantidad, 10))
                  ? parseInt(srvDef.servidores.cantidad, 10)
                  : 0
              ),
            },
            (_, idx) => ({
              id: `${srvDef.id}::srv_${idx + 1}`,
              nombre: `Servidor ${idx + 1}`,
              servicioId: srvDef.id,
              esPolivalente: false,
              esHeterogeneo: false,
              estado: 'libre',
              clienteActual: null,
              finEventoHora: null,
              eventoFinAtencion: null,
              onHoldStack: [],
              bloqueos: new Set(),
              bloqueosPendientes: [],
              suplenciasActivas: [],
              capacidadColasHabilitada: false,
              colasAsignadasIds: new Set(),
              tiposSolicitudRequeridos: false,
              tiposSolicitudIds: new Set(),
              usarTiempoPorSolicitud: Boolean(
                srvDef.servidores?.usar_tiempo_por_solicitud
              ),
              tiemposPorSolicitud:
                srvDef.servidores?.tiempos_por_solicitud || {},
              distribucionAtencion: distribucionDefault,
              tiempoOcupado: 0,
              tiempoOcioso: 0,
              tiempoInterrumpido: 0,
              clientesAtendidos: 0,
              instanteInterrupcionPermanente: null,
            })
          );

    dedicados.forEach((d) => {
      servidoresPorId[d.id] = d;
    });

    const estadisticasPorSolicitud = {};
    if (srvDef.tipos_solicitud_habilitado && srvDef.tipos_solicitud?.length > 0) {
      srvDef.tipos_solicitud.forEach((s) => {
        estadisticasPorSolicitud[s.id] = {
          id: s.id,
          nombre: s.nombre,
          atendidos: 0,
          tiempoAtencionAcumulado: 0,
        };
      });
    } else {
      estadisticasPorSolicitud.__estandar__ = {
        id: '__estandar__',
        nombre: 'Estándar',
        atendidos: 0,
        tiempoAtencionAcumulado: 0,
      };
    }

    const runtimeSrv = {
      ...srvDef,
      tieneLlegadasDirectas: srvDef.llegadas?.distribucion !== 'ninguna',
      proximaLlegadaHora: null,
      eventoProximaLlegada: null,
      cerradoPermanentemente: false,
      instanteInterrupcionPermanente: null,
      distribucionDefault,
      colasOriginales,
      colasOrdenadas,
      colasPorId,
      servidoresDedicados: dedicados,
      estadisticasPorSolicitud,
      atendidos: 0,
      abandonos: 0,
      rechazadosLocales: 0,
      rechazadosGlobales: 0,
      disconformes: 0,
    };
    serviciosPorId[srvDef.id] = runtimeSrv;
    return runtimeSrv;
  });

  const polivalentesRuntime = (config.servidores_polivalentes || []).map((pol) => {
    const asignacionesOrdenadas = [...(pol.asignaciones || [])]
      .sort((a, b) => (a.prioridad || 1) - (b.prioridad || 1))
      .map((a) => ({
        ...a,
        colasIds: new Set(a.colas_ids || []),
        tiposSolicitudIds: new Set(a.tipos_solicitud_ids || []),
      }));

    const asignacionesPorServicio = {};
    asignacionesOrdenadas.forEach((a) => {
      asignacionesPorServicio[a.servicio_id] = a;
    });

    const polRt = {
      id: pol.id,
      nombre: pol.nombre,
      esPolivalente: true,
      prioridad_preemptiva: Boolean(pol.prioridad_preemptiva),
      tiempo_traslado_habilitado: Boolean(pol.tiempo_traslado_habilitado),
      distribucion_traslado: pol.distribucion_traslado,
      asignacionesOrdenadas,
      asignacionesPorServicio,
      interrupciones: pol.interrupciones || [],
      estado: 'libre',
      estadoPrevio: null,
      servicioActualId: null,
      servicioActualNombre: null,
      trasladoDestinoId: null,
      trasladoDestinoNombre: null,
      tiempoTransitoRemanente: 0,
      eventoFinTraslado: null,
      clienteActual: null,
      finEventoHora: null,
      eventoFinAtencion: null,
      onHoldStack: [],
      bloqueos: new Set(),
      bloqueosPendientes: [],
      serviciosAusentesPorBloqueo: {},
      serviciosAusentes: new Set(),
      suplenciasActivas: [],
      tiempoOcupado: 0,
      tiempoOcioso: 0,
      tiempoEnTransito: 0,
      tiempoInterrumpido: 0,
      tiempoPorServicio: {},
      clientesAtendidos: 0,
      trasladosRealizados: 0,
      instanteInterrupcionPermanente: null,
    };
    servidoresPorId[pol.id] = polRt;
    return polRt;
  });

  return {
    agenda,
    serviciosRuntime,
    serviciosPorId,
    polivalentesRuntime,
    servidoresPorId,
    clientesEnSistema: 0,
    capacidadGlobal: config.simulacion?.capacidad_global_sistema ?? Infinity,
    rechazadosCapacidadGlobal: 0,
    siguienteNumeroCliente: () => {
      clienteSeq += 1;
      return clienteSeq;
    },
    llegadaActualPorServicio: {},
    colaActualPorServicio: {},
    solicitudActualPorServicio: {},
    atencionActualPorServidor: {},
    trasladoActualPorPolivalente: {},
    abandonoActualPorServicio: {},
    disconformidadActualPorServicio: {},
    derivacionActualPorServicio: {},
    interrupcionActualPorServicio: {},
    interrupcionActualPorPolivalente: {},
    interrupcionGlobalActual: null,
    interrupcionesActivasMeta: {},
    instInterrupcionSeq: 0,
  };
};

const acumularTiemposMundo = (mundo, nuevoReloj, relojAnterior) => {
  const dt = Math.max(0, nuevoReloj - relojAnterior);
  if (dt <= 0) return;

  mundo.serviciosRuntime.forEach((srv) => {
    srv.servidoresDedicados.forEach((d) => {
      if (d.estado === 'ocupado') d.tiempoOcupado += dt;
      else if (d.estado === 'ausente') d.tiempoInterrumpido += dt;
      else d.tiempoOcioso += dt;
    });
  });

  mundo.polivalentesRuntime.forEach((pol) => {
    if (pol.estado === 'ocupado') {
      pol.tiempoOcupado += dt;
      if (pol.servicioActualId) {
        pol.tiempoPorServicio[pol.servicioActualId] =
          (pol.tiempoPorServicio[pol.servicioActualId] || 0) + dt;
      }
    } else if (pol.estado === 'en_transito') pol.tiempoEnTransito += dt;
    else if (pol.estado === 'ausente') pol.tiempoInterrumpido += dt;
    else pol.tiempoOcioso += dt;
  });
};

const cancelarTimersDeCliente = (cliente) => {
  cancelarEvento(cliente.eventoAbandono);
  cancelarEvento(cliente.eventoDisconformidad);
  cliente.eventoAbandono = null;
  cliente.eventoDisconformidad = null;
};

const recalcularServiciosAusentesPolivalente = (pol) => {
  const combinados = new Set();
  Object.values(pol.serviciosAusentesPorBloqueo).forEach((setIds) => {
    setIds.forEach((id) => combinados.add(id));
  });
  pol.serviciosAusentes = combinados;
};

const iniciarAtencionEnRecurso = (
  mundo,
  recurso,
  cliente,
  cola,
  srvRuntime,
  reloj,
  tiempoRemanente = null
) => {
  cancelarTimersDeCliente(cliente);

  if (cliente.esperoEnCola && tiempoRemanente === null) {
    const espera = Math.max(0, reloj - cliente.horaIngresoCola);
    cola.esperaAcumulada += espera;
    if (espera < cola.esperaMinima) cola.esperaMinima = espera;
    if (espera > cola.esperaMaxima) cola.esperaMaxima = espera;
    cliente.esperoEnCola = false;
  } else if (!cliente.esperoEnCola && tiempoRemanente === null) {
    cola.esperaMinima = 0;
  }

  if (
    tiempoRemanente === null &&
    srvRuntime.tipos_solicitud_habilitado &&
    srvRuntime.tipos_solicitud?.length > 0
  ) {
    mundo.solicitudActualPorServicio[srvRuntime.id] = {
      rnd: cliente.rndSolicitud ?? null,
      nombre: cliente.tipoSolicitudNombre || 'Estándar',
    };
  }

  let duracion = tiempoRemanente;
  let rndAtencion = null;
  if (duracion === null) {
    const dist = resolverDistribucionAtencion(
      recurso,
      srvRuntime,
      cliente.tipoSolicitudId,
      mundo.servidoresPorId
    );
    const gen = generarTiempoContinuo(dist);
    duracion = gen.value;
    rndAtencion = gen.rnd;
  }
  duracion = Math.max(MIN_TIEMPO_POSITIVO, duracion);

  mundo.atencionActualPorServidor[recurso.id] = {
    rnd: rndAtencion,
    tiempo: duracion,
  };

  const finHora = reloj + duracion;
  recurso.estado = 'ocupado';
  recurso.servicioActualId = srvRuntime.id;
  recurso.servicioActualNombre = srvRuntime.nombre;
  recurso.clienteActual = {
    cliente,
    cola,
    srvRuntime,
    duracionPlaneada: duracion,
    horaInicio: reloj,
  };
  recurso.finEventoHora = finHora;

  recurso.eventoFinAtencion = programarEvento(mundo.agenda, {
    tipo: recurso.esPolivalente ? 'fin_atencion_polivalente' : 'fin_atencion',
    hora: finHora,
    nombre: `fin_atencion_${srvRuntime.key}_${recurso.nombre}_c${cliente.numero}`,
    recursoId: recurso.id,
    servicioId: srvRuntime.id,
  });
};

const pausarClienteEnOnHold = (recurso, reloj) => {
  if (!recurso.clienteActual) return;
  cancelarEvento(recurso.eventoFinAtencion);
  recurso.eventoFinAtencion = null;

  const { cliente, cola, srvRuntime } = recurso.clienteActual;
  const restante = Math.max(
    MIN_TIEMPO_POSITIVO,
    (recurso.finEventoHora ?? reloj) - reloj
  );
  recurso.onHoldStack.push({
    cliente,
    cola,
    srvRuntime,
    tiempoRemanente: restante,
  });
  recurso.clienteActual = null;
  recurso.finEventoHora = null;
};

const iniciarTrasladoPolivalente = (
  mundo,
  pol,
  srvDestino,
  reloj,
  duracionForzada = null
) => {
  let dur = duracionForzada;
  if (dur === null) {
    const genTras = generarTiempoContinuo(pol.distribucion_traslado);
    dur = genTras.value;
    mundo.trasladoActualPorPolivalente[pol.id] = {
      rnd: genTras.rnd,
      tiempo: Math.max(MIN_TIEMPO_POSITIVO, dur),
    };
  }
  const finHora = reloj + Math.max(MIN_TIEMPO_POSITIVO, dur);

  pol.estado = 'en_transito';
  pol.trasladoDestinoId = srvDestino.id;
  pol.trasladoDestinoNombre = srvDestino.nombre;
  pol.finEventoHora = finHora;
  if (duracionForzada === null) {
    pol.trasladosRealizados += 1;
  }

  pol.eventoFinTraslado = programarEvento(mundo.agenda, {
    tipo: 'fin_traslado_polivalente',
    hora: finHora,
    nombre: `fin_traslado_${pol.nombre}_${srvDestino.key}`,
    polId: pol.id,
  });
};

const servicioTieneClienteCompatibleParaPolivalente = (srvRuntime, pol) => {
  const colasOrdenadas = srvRuntime.colasOrdenadas;
  for (let c = 0; c < colasOrdenadas.length; c += 1) {
    const cola = colasOrdenadas[c];
    for (let i = 0; i < cola.clientes.length; i += 1) {
      const cl = cola.clientes[i];
      if (
        polivalentePuedeAtender(pol, srvRuntime.id, cola.id, cl.tipoSolicitudId) ||
        pol.suplenciasActivas.some((s) => s.servicioId === srvRuntime.id)
      ) {
        return true;
      }
    }
  }
  return false;
};

const despacharPolivalenteLibre = (mundo, pol, reloj) => {
  if (pol.estado !== 'libre' || pol.bloqueos.size > 0) return false;

  // Priorizar cliente en On-hold salvo que haya un cliente en un servicio de mayor prioridad (si es preemptivo)
  if (pol.onHoldStack.length > 0) {
    const topHold = pol.onHoldStack[pol.onHoldStack.length - 1];
    const topHoldSrvId = topHold.srvRuntime.id;
    const topHoldPrioridad =
      pol.asignacionesPorServicio[topHoldSrvId]?.prioridad ?? Infinity;

    if (pol.prioridad_preemptiva) {
      for (let i = 0; i < pol.asignacionesOrdenadas.length; i += 1) {
        const asig = pol.asignacionesOrdenadas[i];
        if ((asig.prioridad || 1) >= topHoldPrioridad) break;
        if (pol.serviciosAusentes.has(asig.servicio_id)) continue;
        const srvRuntime = mundo.serviciosPorId[asig.servicio_id];
        if (!srvRuntime || srvRuntime.cerradoPermanentemente) continue;
        if (!servicioTieneClienteCompatibleParaPolivalente(srvRuntime, pol)) {
          continue;
        }
        const requiereTraslado =
          pol.tiempo_traslado_habilitado &&
          pol.servicioActualId !== null &&
          pol.servicioActualId !== srvRuntime.id;
        if (requiereTraslado) {
          iniciarTrasladoPolivalente(mundo, pol, srvRuntime, reloj);
          return true;
        }
        const match = extraerClienteCompatible(srvRuntime, pol, false);
        if (match) {
          iniciarAtencionEnRecurso(
            mundo,
            pol,
            match.cliente,
            match.cola,
            srvRuntime,
            reloj
          );
          return true;
        }
      }
    }

    const resumeSrv = topHold.srvRuntime;
    if (
      !resumeSrv.cerradoPermanentemente &&
      !pol.serviciosAusentes.has(resumeSrv.id)
    ) {
      const requiereTraslado =
        pol.tiempo_traslado_habilitado &&
        pol.servicioActualId !== null &&
        pol.servicioActualId !== resumeSrv.id;
      if (requiereTraslado) {
        iniciarTrasladoPolivalente(mundo, pol, resumeSrv, reloj);
        return true;
      }
      const resumeItem = pol.onHoldStack.pop();
      iniciarAtencionEnRecurso(
        mundo,
        pol,
        resumeItem.cliente,
        resumeItem.cola,
        resumeItem.srvRuntime,
        reloj,
        resumeItem.tiempoRemanente
      );
      return true;
    }
  }

  // Evaluar primero sus servicios asignados por prioridad ascendente, luego suplencias activas
  const candidatos = [
    ...pol.asignacionesOrdenadas.map((a) => ({
      servicioId: a.servicio_id,
      esSuplente: false,
    })),
    ...pol.suplenciasActivas.map((s) => ({
      servicioId: s.servicioId,
      esSuplente: true,
    })),
  ];

  for (let i = 0; i < candidatos.length; i += 1) {
    const { servicioId, esSuplente } = candidatos[i];
    if (pol.serviciosAusentes.has(servicioId)) continue;
    const srvRuntime = mundo.serviciosPorId[servicioId];
    if (!srvRuntime || srvRuntime.cerradoPermanentemente) continue;
    if (!servicioTieneClienteCompatibleParaPolivalente(srvRuntime, pol)) {
      continue;
    }

    const requiereTraslado =
      pol.tiempo_traslado_habilitado &&
      pol.servicioActualId !== null &&
      pol.servicioActualId !== srvRuntime.id;

    if (requiereTraslado) {
      iniciarTrasladoPolivalente(mundo, pol, srvRuntime, reloj);
      return true;
    }

    const match = extraerClienteCompatible(srvRuntime, pol, esSuplente);
    if (match) {
      if (pol.servicioActualId === null) {
        pol.servicioActualId = srvRuntime.id;
      }
      iniciarAtencionEnRecurso(
        mundo,
        pol,
        match.cliente,
        match.cola,
        srvRuntime,
        reloj
      );
      return true;
    }
  }

  pol.estado = 'libre';
  pol.finEventoHora = null;
  return false;
};

const intentarDespacharPolivalenteHaciaServicio = (
  mundo,
  pol,
  srvRuntime,
  reloj
) => {
  if (
    pol.estado !== 'libre' ||
    pol.bloqueos.size > 0 ||
    pol.serviciosAusentes.has(srvRuntime.id) ||
    srvRuntime.cerradoPermanentemente
  ) {
    return false;
  }
  const asignado = Boolean(pol.asignacionesPorServicio[srvRuntime.id]);
  const suplente = pol.suplenciasActivas.some(
    (s) => s.servicioId === srvRuntime.id
  );
  if (!asignado && !suplente) return false;
  if (!servicioTieneClienteCompatibleParaPolivalente(srvRuntime, pol)) {
    return false;
  }

  const requiereTraslado =
    pol.tiempo_traslado_habilitado &&
    pol.servicioActualId !== null &&
    pol.servicioActualId !== srvRuntime.id;

  if (requiereTraslado) {
    iniciarTrasladoPolivalente(mundo, pol, srvRuntime, reloj);
    return true;
  }

  const match = extraerClienteCompatible(srvRuntime, pol, suplente);
  if (match) {
    if (pol.servicioActualId === null) {
      pol.servicioActualId = srvRuntime.id;
    }
    iniciarAtencionEnRecurso(
      mundo,
      pol,
      match.cliente,
      match.cola,
      srvRuntime,
      reloj
    );
    return true;
  }
  return false;
};

const reanudarOAtenderEnDedicado = (mundo, srv, reloj) => {
  // Si tiene interrupciones no preemptivas pendientes que siguen vigentes
  while (srv.bloqueosPendientes.length > 0) {
    const pend = srv.bloqueosPendientes.shift();
    if (pend.esPermanente || pend.finHora > reloj) {
      srv.bloqueos.add(pend.instId);
      srv.finEventoHora = pend.esPermanente ? Infinity : pend.finHora;
      if (pend.esPermanente && srv.instanteInterrupcionPermanente === null) {
        srv.instanteInterrupcionPermanente = reloj;
      }
    }
  }

  if (srv.bloqueos.size > 0) {
    srv.estado = 'ausente';
    return;
  }

  const propioSrv = mundo.serviciosPorId[srv.servicioId];

  // Regla §1: Priorizar cliente en On-hold (o cliente en cola de mayor prioridad)
  if (srv.onHoldStack.length > 0) {
    const topHold = srv.onHoldStack[srv.onHoldStack.length - 1];
    // Verificar si en el servicio propio hay un cliente esperando en una cola de MAYOR prioridad (número menor)
    if (propioSrv && propioSrv.prioridad_preemptiva) {
      for (let i = 0; i < propioSrv.colasOrdenadas.length; i += 1) {
        const cola = propioSrv.colasOrdenadas[i];
        if (cola.prioridad >= topHold.cola.prioridad) break;
        if (cola.clientes.length > 0) {
          const match = extraerClienteCompatible(propioSrv, srv, false);
          if (match) {
            iniciarAtencionEnRecurso(
              mundo,
              srv,
              match.cliente,
              match.cola,
              propioSrv,
              reloj
            );
            return;
          }
        }
      }
    }

    const resumeItem = srv.onHoldStack.pop();
    iniciarAtencionEnRecurso(
      mundo,
      srv,
      resumeItem.cliente,
      resumeItem.cola,
      resumeItem.srvRuntime,
      reloj,
      resumeItem.tiempoRemanente
    );
    return;
  }

  // Buscar cliente compatible en el servicio propio
  if (propioSrv && !propioSrv.cerradoPermanentemente) {
    const matchPropio = extraerClienteCompatible(propioSrv, srv, false);
    if (matchPropio) {
      iniciarAtencionEnRecurso(
        mundo,
        srv,
        matchPropio.cliente,
        matchPropio.cola,
        propioSrv,
        reloj
      );
      return;
    }
  }

  // Buscar en servicios donde actúa como suplente
  for (let i = 0; i < srv.suplenciasActivas.length; i += 1) {
    const sup = srv.suplenciasActivas[i];
    const srvAjeno = mundo.serviciosPorId[sup.servicioId];
    if (!srvAjeno || srvAjeno.cerradoPermanentemente) continue;
    const matchSup = extraerClienteCompatible(srvAjeno, srv, true);
    if (matchSup) {
      iniciarAtencionEnRecurso(
        mundo,
        srv,
        matchSup.cliente,
        matchSup.cola,
        srvAjeno,
        reloj
      );
      return;
    }
  }

  srv.estado = 'libre';
  srv.clienteActual = null;
  srv.finEventoHora = null;
};

const encontrarSuplentesLibresParaServicio = (mundo, servicioId, colaId, tipoSolId) => {
  const libres = [];
  Object.values(mundo.servidoresPorId).forEach((rec) => {
    if (rec.esPolivalente) return;
    if (rec.servicioId === servicioId) return;
    if (rec.estado !== 'libre' || rec.bloqueos.size > 0) return;
    if (servidorDedicadoPuedeAtender(rec, servicioId, colaId, tipoSolId)) {
      libres.push(rec);
    }
  });
  return libres;
};

const ingresarClienteAServicio = (
  mundo,
  srvRuntime,
  reloj,
  opciones = {}
) => {
  const { esDerivado = false, reglaDerivacion = null, clienteExistente = null } =
    opciones;

  // 1. Determinar cola de destino
  let cola = srvRuntime.colasOriginales[0];
  let rndCola = null;
  if (!esDerivado) {
    if (srvRuntime.colasOriginales.length > 1) {
      rndCola = generarAleatorio();
      cola = seleccionarPorPorcentaje(
        srvRuntime.colasOriginales,
        'porcentaje_clientes',
        rndCola
      );
      mundo.colaActualPorServicio[srvRuntime.id] = {
        rnd: rndCola,
        nombre: cola?.nombre || null,
      };
    }
  } else if (srvRuntime.colasOriginales.length > 1 && reglaDerivacion) {
    if (reglaDerivacion.modo_ruteo_colas === 'distribucion') {
      rndCola = generarAleatorio();
      const items = srvRuntime.colasOriginales.map((c) => ({
        cola: c,
        pct: Number(reglaDerivacion.distribucion_colas?.[c.id]) || 0,
      }));
      const elegido = seleccionarPorPorcentaje(items, 'pct', rndCola);
      cola = elegido?.cola || cola;
      mundo.colaActualPorServicio[srvRuntime.id] = {
        rnd: rndCola,
        nombre: cola?.nombre || null,
      };
    } else if (reglaDerivacion.cola_destino_id) {
      cola = srvRuntime.colasPorId[reglaDerivacion.cola_destino_id] || cola;
      mundo.colaActualPorServicio[srvRuntime.id] = {
        rnd: null,
        nombre: cola?.nombre || null,
      };
    }
  }

  // 2. Determinar tipo de solicitud (independiente de la cola, regla §4)
  let tipoSolicitudId = null;
  let tipoSolicitudNombre = 'Estándar';
  let rndSolicitud = null;
  if (
    srvRuntime.tipos_solicitud_habilitado &&
    srvRuntime.tipos_solicitud?.length > 0
  ) {
    rndSolicitud = generarAleatorio();
    const sol = seleccionarPorPorcentaje(
      srvRuntime.tipos_solicitud,
      'porcentaje',
      rndSolicitud
    );
    if (sol) {
      tipoSolicitudId = sol.id;
      tipoSolicitudNombre = sol.nombre;
    }
  }

  const cliente = clienteExistente
    ? {
        ...clienteExistente,
        servicioId: srvRuntime.id,
        colaId: cola.id,
        tipoSolicitudId,
        tipoSolicitudNombre,
        rndSolicitud,
        horaIngresoCola: reloj,
        esperoEnCola: false,
        esDisconforme: false,
      }
    : {
        id: `cli_${mundo.siguienteNumeroCliente()}`,
        numero: mundo.clientesEnSistema + 1,
        servicioId: srvRuntime.id,
        colaId: cola.id,
        tipoSolicitudId,
        tipoSolicitudNombre,
        rndSolicitud,
        horaIngresoSistema: reloj,
        horaIngresoCola: reloj,
        esperoEnCola: false,
        esDisconforme: false,
        eventoAbandono: null,
        eventoDisconformidad: null,
      };

  // Si es llegada externa, incrementar clientesEnSistema (capacidad global ya validada antes)
  if (!esDerivado) {
    mundo.clientesEnSistema += 1;
  }

  // 3. Regla §5: Primero buscar servidor dedicado libre del propio servicio
  const dedicadoLibre = srvRuntime.servidoresDedicados.find(
    (d) =>
      d.estado === 'libre' &&
      d.bloqueos.size === 0 &&
      servidorDedicadoPuedeAtender(d, srvRuntime.id, cola.id, tipoSolicitudId)
  );
  if (dedicadoLibre) {
    cola.atendidosDirectos += 1;
    iniciarAtencionEnRecurso(
      mundo,
      dedicadoLibre,
      cliente,
      cola,
      srvRuntime,
      reloj
    );
    return;
  }

  // Buscar suplente dedicado externo libre si existe alguno cubriendo una interrupción
  const suplentesLibres = encontrarSuplentesLibresParaServicio(
    mundo,
    srvRuntime.id,
    cola.id,
    tipoSolicitudId
  );
  if (suplentesLibres.length > 0) {
    cola.atendidosDirectos += 1;
    iniciarAtencionEnRecurso(
      mundo,
      suplentesLibres[0],
      cliente,
      cola,
      srvRuntime,
      reloj
    );
    return;
  }

  // 4. Prioridad Preemptiva (On-hold) si algún servidor atiende cola de menor prioridad
  if (srvRuntime.prioridad_preemptiva && srvRuntime.colasOriginales.length > 1) {
    const victima = srvRuntime.servidoresDedicados.find(
      (d) =>
        d.estado === 'ocupado' &&
        d.bloqueos.size === 0 &&
        d.clienteActual?.srvRuntime?.id === srvRuntime.id &&
        d.clienteActual.cola.prioridad > cola.prioridad &&
        servidorDedicadoPuedeAtender(d, srvRuntime.id, cola.id, tipoSolicitudId)
    );
    if (victima) {
      pausarClienteEnOnHold(victima, reloj);
      cola.atendidosDirectos += 1;
      iniciarAtencionEnRecurso(
        mundo,
        victima,
        cliente,
        cola,
        srvRuntime,
        reloj
      );
      return;
    }
  }

  // 5. Intentar asignar a un servidor polivalente libre (sin espera en cola si ya está en el sitio o sin traslado)
  const polivalentesLibres = mundo.polivalentesRuntime.filter(
    (pol) =>
      pol.estado === 'libre' &&
      pol.bloqueos.size === 0 &&
      !pol.serviciosAusentes.has(srvRuntime.id) &&
      (polivalentePuedeAtender(pol, srvRuntime.id, cola.id, tipoSolicitudId) ||
        pol.suplenciasActivas.some((s) => s.servicioId === srvRuntime.id))
  );

  // Priorizar polivalente que ya está posicionado en el servicio o sin traslado
  const polInmediato = polivalentesLibres.find(
    (pol) =>
      !pol.tiempo_traslado_habilitado ||
      pol.servicioActualId === null ||
      pol.servicioActualId === srvRuntime.id
  );
  if (polInmediato) {
    if (polInmediato.servicioActualId === null) {
      polInmediato.servicioActualId = srvRuntime.id;
    }
    cola.atendidosDirectos += 1;
    iniciarAtencionEnRecurso(
      mundo,
      polInmediato,
      cliente,
      cola,
      srvRuntime,
      reloj
    );
    return;
  }

  // 5b. Prioridad preemptiva entre servicios en servidores polivalentes
  let polVictimaParaTraslado = null;
  const polVictima = mundo.polivalentesRuntime.find((pol) => {
    if (!pol.prioridad_preemptiva) return false;
    if (pol.estado !== 'ocupado' || pol.bloqueos.size > 0) return false;
    if (pol.serviciosAusentes.has(srvRuntime.id)) return false;
    if (
      !polivalentePuedeAtender(pol, srvRuntime.id, cola.id, tipoSolicitudId)
    ) {
      return false;
    }
    const asigNuevo = pol.asignacionesPorServicio[srvRuntime.id];
    const asigActual = pol.asignacionesPorServicio[pol.servicioActualId];
    if (!asigNuevo || !asigActual) return false;
    return (asigNuevo.prioridad || 1) < (asigActual.prioridad || 1);
  });
  if (polVictima) {
    pausarClienteEnOnHold(polVictima, reloj);
    const requiereTraslado =
      polVictima.tiempo_traslado_habilitado &&
      polVictima.servicioActualId !== null &&
      polVictima.servicioActualId !== srvRuntime.id;
    if (requiereTraslado) {
      polVictimaParaTraslado = polVictima;
    } else {
      cola.atendidosDirectos += 1;
      iniciarAtencionEnRecurso(
        mundo,
        polVictima,
        cliente,
        cola,
        srvRuntime,
        reloj
      );
      return;
    }
  }

  // 6. Verificar capacidad máxima de la cola local antes de encolar
  if (cola.capacidad_habilitada && cola.clientes.length >= cola.capacidad_maxima) {
    cola.rechazados += 1;
    srvRuntime.rechazadosLocales += 1;
    mundo.clientesEnSistema = Math.max(0, mundo.clientesEnSistema - 1);
    return;
  }

  // 7. Encolar cliente y programar temporizadores independientes (abandono & disconformidad)
  cliente.esperoEnCola = true;
  cola.clientes.push(cliente);
  cola.ingresosACola += 1;
  if (cola.clientes.length > cola.longitudMaxima) {
    cola.longitudMaxima = cola.clientes.length;
  }

  if (cola.tiempo_disconformidad_habilitado) {
    const genDis = generarTiempoContinuo(cola.disconformidad_dist);
    const dtDis = Math.max(MIN_TIEMPO_POSITIVO, genDis.value);
    mundo.disconformidadActualPorServicio[srvRuntime.id] = {
      rnd: genDis.rnd,
      tiempo: dtDis,
    };
    cliente.eventoDisconformidad = programarEvento(mundo.agenda, {
      tipo: 'disconformidad_cliente',
      hora: reloj + dtDis,
      nombre: `disconformidad_${srvRuntime.key}_c${cliente.numero}`,
      servicioId: srvRuntime.id,
      colaId: cola.id,
      cliente,
    });
  }

  if (cola.abandono_habilitado) {
    const genAb = generarTiempoContinuo(cola.abandono_dist);
    const dtAb = Math.max(MIN_TIEMPO_POSITIVO, genAb.value);
    mundo.abandonoActualPorServicio[srvRuntime.id] = {
      rnd: genAb.rnd,
      tiempo: dtAb,
    };
    cliente.eventoAbandono = programarEvento(mundo.agenda, {
      tipo: 'abandono_cliente',
      hora: reloj + dtAb,
      nombre: `abandono_${srvRuntime.key}_c${cliente.numero}`,
      servicioId: srvRuntime.id,
      colaId: cola.id,
      cliente,
    });
  }

  // Si un polivalente fue interrumpido por prioridad y requiere traslado, despacharlo ahora
  if (polVictimaParaTraslado) {
    iniciarTrasladoPolivalente(
      mundo,
      polVictimaParaTraslado,
      srvRuntime,
      reloj
    );
  } else if (polivalentesLibres.length > 0) {
    // Si había polivalente libre en otro servicio, enviarlo en tránsito hacia este servicio
    iniciarTrasladoPolivalente(mundo, polivalentesLibres[0], srvRuntime, reloj);
  }
};

const procesarFinAtencionGeneral = (mundo, ev, reloj) => {
  const recurso = mundo.servidoresPorId[ev.recursoId];
  if (!recurso || !recurso.clienteActual) return;

  const { cliente, cola, srvRuntime, horaInicio } = recurso.clienteActual;
  const tiempoAtencionReal = Math.max(0, reloj - horaInicio);

  // Actualizar contadores
  srvRuntime.atendidos += 1;
  cola.atendidos += 1;
  recurso.clientesAtendidos += 1;

  const solKey =
    cliente.tipoSolicitudId && srvRuntime.estadisticasPorSolicitud[cliente.tipoSolicitudId]
      ? cliente.tipoSolicitudId
      : '__estandar__';
  const estSol = srvRuntime.estadisticasPorSolicitud[solKey];
  if (estSol) {
    estSol.atendidos += 1;
    estSol.tiempoAtencionAcumulado += tiempoAtencionReal;
  }

  recurso.clienteActual = null;
  recurso.finEventoHora = null;
  recurso.eventoFinAtencion = null;

  // Evaluar derivación subsiguiente (incluye auto-derivación)
  let derivado = false;
  if (srvRuntime.servicios_subsiguientes?.length > 0) {
    const rndDer = generarAleatorio();
    const probPct = rndDer * 100;
    let acum = 0;
    for (let i = 0; i < srvRuntime.servicios_subsiguientes.length; i += 1) {
      const der = srvRuntime.servicios_subsiguientes[i];
      acum += Number(der.probabilidad) || 0;
      if (probPct <= acum && der.servicio_destino_id) {
        const srvDestino = mundo.serviciosPorId[der.servicio_destino_id];
        if (srvDestino && !srvDestino.cerradoPermanentemente) {
          derivado = true;
          mundo.derivacionActualPorServicio[srvRuntime.id] = {
            rnd: rndDer,
            destino: srvDestino.nombre,
          };
          ingresarClienteAServicio(mundo, srvDestino, reloj, {
            esDerivado: true,
            reglaDerivacion: der,
            clienteExistente: cliente,
          });
        }
        break;
      }
    }
    if (!derivado) {
      mundo.derivacionActualPorServicio[srvRuntime.id] = {
        rnd: rndDer,
        destino: 'Sale del sistema',
      };
    }
  }

  if (!derivado) {
    mundo.clientesEnSistema = Math.max(0, mundo.clientesEnSistema - 1);
  }

  // Continuar trabajo en el recurso que quedó libre
  if (recurso.esPolivalente) {
    while (recurso.bloqueosPendientes.length > 0) {
      const pend = recurso.bloqueosPendientes.shift();
      if (pend.esPermanente || pend.finHora > reloj) {
        recurso.bloqueos.add(pend.instId);
        recurso.finEventoHora = pend.esPermanente ? Infinity : pend.finHora;
        if (pend.esPermanente && recurso.instanteInterrupcionPermanente === null) {
          recurso.instanteInterrupcionPermanente = reloj;
        }
      }
    }
    if (recurso.bloqueos.size > 0) {
      recurso.estado = 'ausente';
      return;
    }
    recurso.estado = 'libre';
    despacharPolivalenteLibre(mundo, recurso, reloj);
  } else {
    reanudarOAtenderEnDedicado(mundo, recurso, reloj);
  }
};

const aplicarBloqueoAServidor = (
  mundo,
  recurso,
  instId,
  esPreemptiva,
  finHora,
  esPermanente,
  reloj,
  serviciosParciales = null
) => {
  if (recurso.esPolivalente && serviciosParciales && serviciosParciales.size > 0) {
    recurso.serviciosAusentesPorBloqueo[instId] = serviciosParciales;
    recalcularServiciosAusentesPolivalente(recurso);

    // Si todos sus servicios quedaron ausentes, se comporta como bloqueo total
    const todosAusentes = recurso.asignacionesOrdenadas.every((a) =>
      recurso.serviciosAusentes.has(a.servicio_id)
    );
    if (!todosAusentes) {
      // Si está en tránsito justo hacia un servicio ausente, cancelar o pausar tránsito
      if (
        recurso.estado === 'en_transito' &&
        recurso.serviciosAusentes.has(recurso.trasladoDestinoId)
      ) {
        cancelarEvento(recurso.eventoFinTraslado);
        recurso.eventoFinTraslado = null;
        if (esPermanente) {
          recurso.trasladoDestinoId = null;
          recurso.trasladoDestinoNombre = null;
          recurso.tiempoTransitoRemanente = 0;
          recurso.finEventoHora = null;
          recurso.estado = 'libre';
          despacharPolivalenteLibre(mundo, recurso, reloj);
        } else {
          recurso.tiempoTransitoRemanente = Math.max(
            MIN_TIEMPO_POSITIVO,
            (recurso.finEventoHora ?? reloj) - reloj
          );
          recurso.estadoPrevio = 'en_transito';
          recurso.estado = 'ausente';
          recurso.finEventoHora = finHora;
          recurso.bloqueos.add(instId);
        }
      } else if (
        recurso.estado === 'ocupado' &&
        recurso.serviciosAusentes.has(recurso.servicioActualId)
      ) {
        if (esPreemptiva) {
          pausarClienteEnOnHold(recurso, reloj);
          recurso.estado = 'libre';
          despacharPolivalenteLibre(mundo, recurso, reloj);
        }
      }
      return;
    }
  }

  if (recurso.esPolivalente && recurso.estado === 'en_transito') {
    cancelarEvento(recurso.eventoFinTraslado);
    recurso.eventoFinTraslado = null;
    recurso.tiempoTransitoRemanente = Math.max(
      MIN_TIEMPO_POSITIVO,
      (recurso.finEventoHora ?? reloj) - reloj
    );
    recurso.estadoPrevio = 'en_transito';
    recurso.estado = 'ausente';
    recurso.finEventoHora = esPermanente ? Infinity : finHora;
    recurso.bloqueos.add(instId);
    if (esPermanente && recurso.instanteInterrupcionPermanente === null) {
      recurso.instanteInterrupcionPermanente = reloj;
    }
    return;
  }

  if (recurso.estado === 'ocupado' && !esPreemptiva) {
    recurso.bloqueosPendientes.push({ instId, finHora, esPermanente });
    return;
  }

  if (recurso.estado === 'ocupado') {
    pausarClienteEnOnHold(recurso, reloj);
  }
  recurso.bloqueos.add(instId);
  recurso.estado = 'ausente';
  recurso.finEventoHora = esPermanente ? Infinity : finHora;
  if (esPermanente && recurso.instanteInterrupcionPermanente === null) {
    recurso.instanteInterrupcionPermanente = reloj;
  }
};

const procesarInicioInterrupcion = (mundo, ev, reloj) => {
  const { def, scope } = ev;
  const durObj = sortearDuracionInterrupcion(def);
  const esPermanente = durObj.valor === Infinity;
  const finHora = esPermanente
    ? Infinity
    : reloj + Math.max(MIN_TIEMPO_POSITIVO, durObj.valor);

  let rndIntProx = null;
  let proxIntHora = null;
  if (def.modo_programacion === 'periodica' && !esPermanente) {
    const genInt = generarTiempoContinuo(def.intervalo_dist);
    const dtInt = Math.max(MIN_TIEMPO_POSITIVO, genInt.value);
    rndIntProx = genInt.rnd;
    proxIntHora = reloj + dtInt;
    programarEvento(mundo.agenda, {
      tipo: 'inicio_interrupcion',
      hora: proxIntHora,
      nombre: `interrupcion_${def.nombre}`,
      scope,
      def,
      servicioId: ev.servicioId,
      polId: ev.polId,
    });
  }

  const metaInt = {
    rndDur: durObj.rnd,
    duracion: esPermanente ? Infinity : Math.max(MIN_TIEMPO_POSITIVO, durObj.valor),
    rndProx: rndIntProx,
    proxima: proxIntHora,
  };
  if (scope === 'local' && ev.servicioId) {
    mundo.interrupcionActualPorServicio[ev.servicioId] = metaInt;
  } else if (scope === 'polivalente' && ev.polId) {
    mundo.interrupcionActualPorPolivalente[ev.polId] = metaInt;
  } else if (scope === 'global') {
    mundo.interrupcionGlobalActual = metaInt;
  }

  mundo.instInterrupcionSeq += 1;
  const instId = `inst_${mundo.instInterrupcionSeq}`;
  const esPreemptiva = def.prioridad_interrupcion === 'preemptiva';
  const tocados = [];
  const suplentesADespachar = [];

  if (scope === 'local') {
    const afectadosSet = new Set(def.servidores_afectados_ids || []);
    const contingenciaSet = new Set(def.servidores_contingencia_ids || []);
    const afectadosRecursos = [];

    afectadosSet.forEach((id) => {
      const rec = mundo.servidoresPorId[id];
      if (rec) afectadosRecursos.push(rec);
    });

    const algunoAfectadoOcupado = afectadosRecursos.some(
      (r) => r.estado === 'ocupado'
    );

    afectadosRecursos.forEach((rec) => {
      aplicarBloqueoAServidor(
        mundo,
        rec,
        instId,
        esPreemptiva,
        finHora,
        esPermanente,
        reloj
      );
      tocados.push(rec);
    });

    // Regla §4: Contingencia se activa si los afectados están ocupados
    if (algunoAfectadoOcupado) {
      contingenciaSet.forEach((cId) => {
        if (afectadosSet.has(cId)) return;
        const recC = mundo.servidoresPorId[cId];
        if (recC) {
          aplicarBloqueoAServidor(
            mundo,
            recC,
            instId,
            esPreemptiva,
            finHora,
            esPermanente,
            reloj
          );
          tocados.push(recC);
        }
      });
    }

    // Regla §4 y §1 Final: Suplencia (contingencia prevalece sobre suplencia)
    const afectadoBaseId = afectadosRecursos[0]?.id || null;
    (def.servidores_suplencia_ids || []).forEach((sId) => {
      if (afectadosSet.has(sId) || contingenciaSet.has(sId)) return;
      const recS = mundo.servidoresPorId[sId];
      if (recS && !esPermanente) {
        recS.suplenciasActivas.push({
          instId,
          servicioId: ev.servicioId,
          afectadoId: afectadoBaseId,
        });
        tocados.push(recS);
        suplentesADespachar.push({ recS, servicioId: ev.servicioId });
      }
    });
  } else if (scope === 'polivalente') {
    const pol = mundo.servidoresPorId[ev.polId];
    if (pol) {
      const parciales =
        def.servicios_afectados_ids?.length > 0
          ? new Set(def.servicios_afectados_ids)
          : null;
      aplicarBloqueoAServidor(
        mundo,
        pol,
        instId,
        esPreemptiva,
        finHora,
        esPermanente,
        reloj,
        parciales
      );
      tocados.push(pol);
    }
  } else if (scope === 'global') {
    const serviciosObjetivo =
      def.alcance === 'todos'
        ? mundo.serviciosRuntime
        : (def.servicios_ids || [])
            .map((id) => mundo.serviciosPorId[id])
            .filter(Boolean);

    if (esPermanente) {
      const serviciosCerradosIds = new Set(serviciosObjetivo.map((s) => s.id));
      serviciosObjetivo.forEach((srv) => {
        srv.cerradoPermanentemente = true;
        if (srv.instanteInterrupcionPermanente === null) {
          srv.instanteInterrupcionPermanente = reloj;
        }
        // Interrumpir toda llegada directa programada al servicio
        if (srv.eventoProximaLlegada) {
          cancelarEvento(srv.eventoProximaLlegada);
          srv.eventoProximaLlegada = null;
        }
        srv.proximaLlegadaHora = null;

        // Mantener clientes en cola para registrar estado final, cancelando sus temporizadores
        srv.colasOriginales.forEach((cola) => {
          cola.clientes.forEach((cliente) => {
            cancelarTimersDeCliente(cliente);
          });
        });
      });

      // Remover suplencias activas hacia los servicios cerrados permanentemente
      Object.values(mundo.servidoresPorId).forEach((rec) => {
        if (rec.suplenciasActivas?.length > 0) {
          rec.suplenciasActivas = rec.suplenciasActivas.filter(
            (sup) => !serviciosCerradosIds.has(sup.servicioId)
          );
        }
      });
    }

    serviciosObjetivo.forEach((srv) => {
      srv.servidoresDedicados.forEach((d) => {
        aplicarBloqueoAServidor(
          mundo,
          d,
          instId,
          esPreemptiva,
          finHora,
          esPermanente,
          reloj
        );
        tocados.push(d);
      });
    });

    if (def.afecta_polivalentes) {
      mundo.polivalentesRuntime.forEach((pol) => {
        const parciales =
          def.alcance === 'todos'
            ? null
            : new Set(serviciosObjetivo.map((s) => s.id));
        aplicarBloqueoAServidor(
          mundo,
          pol,
          instId,
          esPreemptiva,
          finHora,
          esPermanente,
          reloj,
          parciales
        );
        tocados.push(pol);
      });
    }
  }

  // Si los suplentes quedaron habilitados y libres, tomar clientes de la cola afectada
  suplentesADespachar.forEach(({ recS, servicioId }) => {
    if (recS.estado === 'libre' && recS.bloqueos.size === 0) {
      const srvObjetivo = mundo.serviciosPorId[servicioId];
      if (!srvObjetivo) return;
      if (recS.esPolivalente) {
        intentarDespacharPolivalenteHaciaServicio(mundo, recS, srvObjetivo, reloj);
      } else {
        const match = extraerClienteCompatible(srvObjetivo, recS, true);
        if (match) {
          iniciarAtencionEnRecurso(
            mundo,
            recS,
            match.cliente,
            match.cola,
            srvObjetivo,
            reloj
          );
        }
      }
    }
  });

  if (!esPermanente) {
    mundo.interrupcionesActivasMeta[instId] = { tocados };
    programarEvento(mundo.agenda, {
      tipo: 'fin_interrupcion',
      hora: finHora,
      nombre: `fin_interrupcion_${def.nombre}`,
      instId,
    });
  }
};

const procesarFinInterrupcion = (mundo, ev, reloj) => {
  const meta = mundo.interrupcionesActivasMeta[ev.instId];
  if (!meta) return;
  delete mundo.interrupcionesActivasMeta[ev.instId];

  meta.tocados.forEach((rec) => {
    rec.bloqueos.delete(ev.instId);
    rec.bloqueosPendientes = rec.bloqueosPendientes.filter(
      (b) => b.instId !== ev.instId
    );
    rec.suplenciasActivas = rec.suplenciasActivas.filter(
      (s) => s.instId !== ev.instId
    );

    if (rec.esPolivalente && rec.serviciosAusentesPorBloqueo[ev.instId]) {
      delete rec.serviciosAusentesPorBloqueo[ev.instId];
      recalcularServiciosAusentesPolivalente(rec);
    }

    if (rec.bloqueos.size === 0 && rec.estado === 'ausente') {
      if (
        rec.esPolivalente &&
        rec.estadoPrevio === 'en_transito' &&
        rec.trasladoDestinoId
      ) {
        rec.estadoPrevio = null;
        const srvDest = mundo.serviciosPorId[rec.trasladoDestinoId];
        if (srvDest) {
          iniciarTrasladoPolivalente(
            mundo,
            rec,
            srvDest,
            reloj,
            rec.tiempoTransitoRemanente
          );
          rec.tiempoTransitoRemanente = 0;
          return;
        }
      }

      if (rec.onHoldStack.length > 0) {
        const item = rec.onHoldStack.pop();
        iniciarAtencionEnRecurso(
          mundo,
          rec,
          item.cliente,
          item.cola,
          item.srvRuntime,
          reloj,
          item.tiempoRemanente
        );
        return;
      }

      rec.estado = 'libre';
      rec.finEventoHora = null;
      if (rec.esPolivalente) {
        despacharPolivalenteLibre(mundo, rec, reloj);
      } else {
        reanudarOAtenderEnDedicado(mundo, rec, reloj);
      }
    } else if (rec.esPolivalente && rec.estado === 'libre') {
      despacharPolivalenteLibre(mundo, rec, reloj);
    }
  });
};

/**
 * Ejecuta una corrida única completa del sistema de colas configurado.
 * @param {object} config - Configuración serializada en horas.
 * @returns {{ cabeceras: Array, filas: Array, metricas: object }}
 */
export const gestorSimulacion = (config) => {
  const mundo = construirMundoSimulacion(config);
  const cabeceras = generarPlantillaCabeceras(config);

  const simularPorTiempo = config.simulacion?.tipo_simulacion === 'tiempo';
  const horasASimular = Number(config.simulacion?.tiempo_simulacion) || 12;
  const horaInicioDisplay = Math.max(
    0,
    Number(config.simulacion?.hora_desde) || 0
  );
  const cantidadDeFilasObjetivo =
    parseInt(config.simulacion?.cantidad_de_filas, 10) || 10000;
  const filaInicioDisplay = Math.max(
    0,
    parseInt(config.simulacion?.fila_desde, 10) || 0
  );
  const filasAMostrarCount = Math.max(
    1,
    parseInt(config.simulacion?.filas_a_mostrar, 10) || 300
  );

  // Programar primeras llegadas de servicios con llegadas directas
  mundo.serviciosRuntime.forEach((srv) => {
    if (srv.tieneLlegadasDirectas) {
      const { value, rnd } = generarTiempoContinuo(srv.llegadas);
      const hora = Math.max(MIN_TIEMPO_POSITIVO, value);
      srv.proximaLlegadaHora = hora;
      mundo.llegadaActualPorServicio[srv.id] = { rnd, tiempo: hora };
      srv.eventoProximaLlegada = programarEvento(mundo.agenda, {
        tipo: 'llegada_cliente',
        hora,
        nombre: `llegada_${srv.key}`,
        servicioId: srv.id,
      });
    }

    // Programar primeras ocurrencias de interrupciones locales
    (srv.interrupciones || []).forEach((intDef) => {
      const { value } = generarTiempoContinuo(intDef.primera_ocurrencia_dist);
      programarEvento(mundo.agenda, {
        tipo: 'inicio_interrupcion',
        hora: Math.max(MIN_TIEMPO_POSITIVO, value),
        nombre: `interrupcion_${srv.key}_${intDef.nombre}`,
        scope: 'local',
        def: intDef,
        servicioId: srv.id,
      });
    });
  });

  // Programar interrupciones de polivalentes
  mundo.polivalentesRuntime.forEach((pol) => {
    (pol.interrupciones || []).forEach((intDef) => {
      const { value } = generarTiempoContinuo(intDef.primera_ocurrencia_dist);
      programarEvento(mundo.agenda, {
        tipo: 'inicio_interrupcion',
        hora: Math.max(MIN_TIEMPO_POSITIVO, value),
        nombre: `interrupcion_${pol.nombre}_${intDef.nombre}`,
        scope: 'polivalente',
        def: intDef,
        polId: pol.id,
      });
    });
  });

  // Programar interrupciones globales
  (config.interrupciones_globales || []).forEach((intG) => {
    const { value } = generarTiempoContinuo(intG.primera_ocurrencia_dist);
    programarEvento(mundo.agenda, {
      tipo: 'inicio_interrupcion',
      hora: Math.max(MIN_TIEMPO_POSITIVO, value),
      nombre: `interrupcion_global_${intG.nombre}`,
      scope: 'global',
      def: intG,
    });
  });

  const filasParaDisplay = [];
  let relojActual = 0;
  let indiceFila = 0;

  // Fila inicial t = 0
  const entraInicial = simularPorTiempo
    ? horaInicioDisplay <= 0
    : filaInicioDisplay <= 1;
  if (entraInicial && filasParaDisplay.length < filasAMostrarCount) {
    filasParaDisplay.push(
      capturarInstantaneaFila({
        indiceFila: 0,
        eventoNombre: 'inicio_simulacion',
        reloj: 0,
        serviciosRuntime: mundo.serviciosRuntime,
        polivalentesRuntime: mundo.polivalentesRuntime,
        llegadaActualPorServicio: mundo.llegadaActualPorServicio,
        colaActualPorServicio: mundo.colaActualPorServicio,
        solicitudActualPorServicio: mundo.solicitudActualPorServicio,
        atencionActualPorServidor: mundo.atencionActualPorServidor,
        trasladoActualPorPolivalente: mundo.trasladoActualPorPolivalente,
        abandonoActualPorServicio: mundo.abandonoActualPorServicio,
        disconformidadActualPorServicio: mundo.disconformidadActualPorServicio,
        derivacionActualPorServicio: mundo.derivacionActualPorServicio,
        interrupcionActualPorServicio: mundo.interrupcionActualPorServicio,
        interrupcionActualPorPolivalente: mundo.interrupcionActualPorPolivalente,
        interrupcionGlobalActual: mundo.interrupcionGlobalActual,
      })
    );
  }

  let ultimaInstantanea = filasParaDisplay[0] || null;
  indiceFila = 1;

  while (indiceFila <= SAFEGUARD_MAX_ITERATIONS) {
    if (!simularPorTiempo && indiceFila > cantidadDeFilasObjetivo) break;
    const ev = extraerProximoEvento(mundo.agenda);
    if (!ev) break;
    if (simularPorTiempo && ev.hora > horasASimular) {
      acumularTiemposMundo(mundo, horasASimular, relojActual);
      relojActual = horasASimular;
      break;
    }

    acumularTiemposMundo(mundo, ev.hora, relojActual);
    relojActual = ev.hora;
    mundo.llegadaActualPorServicio = {};
    mundo.colaActualPorServicio = {};
    mundo.solicitudActualPorServicio = {};
    mundo.atencionActualPorServidor = {};
    mundo.trasladoActualPorPolivalente = {};
    mundo.abandonoActualPorServicio = {};
    mundo.disconformidadActualPorServicio = {};
    mundo.derivacionActualPorServicio = {};
    mundo.interrupcionActualPorServicio = {};
    mundo.interrupcionActualPorPolivalente = {};
    mundo.interrupcionGlobalActual = null;

    if (ev.tipo === 'llegada_cliente') {
      const srv = mundo.serviciosPorId[ev.servicioId];
      if (srv && !srv.cerradoPermanentemente) {
        const { value, rnd } = generarTiempoContinuo(srv.llegadas);
        const dt = Math.max(MIN_TIEMPO_POSITIVO, value);
        srv.proximaLlegadaHora = relojActual + dt;
        mundo.llegadaActualPorServicio[srv.id] = { rnd, tiempo: dt };
        srv.eventoProximaLlegada = programarEvento(mundo.agenda, {
          tipo: 'llegada_cliente',
          hora: relojActual + dt,
          nombre: `llegada_${srv.key}`,
          servicioId: srv.id,
        });

        // Capacidad global del sistema aplica únicamente a llegadas externas
        if (mundo.clientesEnSistema >= mundo.capacidadGlobal) {
          mundo.rechazadosCapacidadGlobal += 1;
          srv.rechazadosGlobales += 1;
        } else {
          ingresarClienteAServicio(mundo, srv, relojActual, {
            esDerivado: false,
          });
        }
      }
    } else if (
      ev.tipo === 'fin_atencion' ||
      ev.tipo === 'fin_atencion_polivalente'
    ) {
      procesarFinAtencionGeneral(mundo, ev, relojActual);
    } else if (ev.tipo === 'fin_traslado_polivalente') {
      const pol = mundo.servidoresPorId[ev.polId];
      if (pol && pol.estado === 'en_transito') {
        pol.servicioActualId = pol.trasladoDestinoId;
        pol.servicioActualNombre = pol.trasladoDestinoNombre;
        pol.trasladoDestinoId = null;
        pol.trasladoDestinoNombre = null;
        pol.eventoFinTraslado = null;
        pol.finEventoHora = null;
        pol.estado = 'libre';

        const srvDest = mundo.serviciosPorId[pol.servicioActualId];
        const topHold =
          pol.onHoldStack.length > 0
            ? pol.onHoldStack[pol.onHoldStack.length - 1]
            : null;
        if (
          topHold &&
          srvDest &&
          topHold.srvRuntime.id === srvDest.id &&
          !srvDest.cerradoPermanentemente &&
          !pol.serviciosAusentes.has(srvDest.id)
        ) {
          const resumeItem = pol.onHoldStack.pop();
          iniciarAtencionEnRecurso(
            mundo,
            pol,
            resumeItem.cliente,
            resumeItem.cola,
            resumeItem.srvRuntime,
            relojActual,
            resumeItem.tiempoRemanente
          );
        } else if (
          !srvDest ||
          !intentarDespacharPolivalenteHaciaServicio(
            mundo,
            pol,
            srvDest,
            relojActual
          )
        ) {
          despacharPolivalenteLibre(mundo, pol, relojActual);
        }
      }
    } else if (ev.tipo === 'disconformidad_cliente') {
      const { cliente, servicioId, colaId } = ev;
      const srv = mundo.serviciosPorId[servicioId];
      const cola = srv?.colasPorId[colaId];
      if (
        srv &&
        cola &&
        cliente.esperoEnCola &&
        !cliente.abandonado &&
        cola.clientes.includes(cliente) &&
        !cliente.esDisconforme
      ) {
        cliente.esDisconforme = true;
        cliente.eventoDisconformidad = null;
        cola.disconformes += 1;
        srv.disconformes += 1;
      }
    } else if (ev.tipo === 'abandono_cliente') {
      const { cliente, servicioId, colaId } = ev;
      const srv = mundo.serviciosPorId[servicioId];
      const cola = srv?.colasPorId[colaId];
      if (srv && cola) {
        const idx = cola.clientes.indexOf(cliente);
        if (idx !== -1) {
          cola.clientes.splice(idx, 1);
          cliente.abandonado = true;
          // Abandono prevalece sobre disconformidad acumulada si ya había superado el umbral
          if (cliente.esDisconforme) {
            cliente.esDisconforme = false;
            cola.disconformes = Math.max(0, cola.disconformes - 1);
            srv.disconformes = Math.max(0, srv.disconformes - 1);
          }
          cancelarTimersDeCliente(cliente);
          const espAb = Math.max(0, relojActual - cliente.horaIngresoCola);
          cola.esperaAcumulada += espAb;
          if (espAb < cola.esperaMinima) cola.esperaMinima = espAb;
          if (espAb > cola.esperaMaxima) cola.esperaMaxima = espAb;
          cola.abandonos += 1;
          srv.abandonos += 1;
          mundo.clientesEnSistema = Math.max(0, mundo.clientesEnSistema - 1);
        }
      }
    } else if (ev.tipo === 'inicio_interrupcion') {
      procesarInicioInterrupcion(mundo, ev, relojActual);
    } else if (ev.tipo === 'fin_interrupcion') {
      procesarFinInterrupcion(mundo, ev, relojActual);
    }

    ultimaInstantanea = capturarInstantaneaFila({
      indiceFila,
      eventoNombre: ev.nombre,
      reloj: relojActual,
      serviciosRuntime: mundo.serviciosRuntime,
      polivalentesRuntime: mundo.polivalentesRuntime,
      llegadaActualPorServicio: mundo.llegadaActualPorServicio,
      colaActualPorServicio: mundo.colaActualPorServicio,
      solicitudActualPorServicio: mundo.solicitudActualPorServicio,
      atencionActualPorServidor: mundo.atencionActualPorServidor,
      trasladoActualPorPolivalente: mundo.trasladoActualPorPolivalente,
      abandonoActualPorServicio: mundo.abandonoActualPorServicio,
      disconformidadActualPorServicio: mundo.disconformidadActualPorServicio,
      derivacionActualPorServicio: mundo.derivacionActualPorServicio,
      interrupcionActualPorServicio: mundo.interrupcionActualPorServicio,
      interrupcionActualPorPolivalente: mundo.interrupcionActualPorPolivalente,
      interrupcionGlobalActual: mundo.interrupcionGlobalActual,
    });

    const cumpleRangoDisplay = simularPorTiempo
      ? relojActual >= horaInicioDisplay
      : indiceFila >= filaInicioDisplay;

    if (cumpleRangoDisplay && filasParaDisplay.length < filasAMostrarCount) {
      filasParaDisplay.push(ultimaInstantanea);
    }

    indiceFila += 1;
  }

  if (
    ultimaInstantanea &&
    filasParaDisplay[filasParaDisplay.length - 1]?.simulacion !==
      ultimaInstantanea.simulacion
  ) {
    filasParaDisplay.push(ultimaInstantanea);
  }

  const metricas = generarMetricasFinales({
    relojFinal: relojActual,
    serviciosRuntime: mundo.serviciosRuntime,
    polivalentesRuntime: mundo.polivalentesRuntime,
    rechazadosCapacidadGlobal: mundo.rechazadosCapacidadGlobal,
    capacidadGlobalSistema: mundo.capacidadGlobal,
  });

  return {
    cabeceras,
    filas: filasParaDisplay,
    metricas,
  };
};
