import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  SIMULACION_POR_DEFECTO,
  crearServiciosDemo,
  generarServicioKey,
} from '../services/config';
import {
  calcularResumenSistema,
  convertirConfigCompletaUnidad,
  crearInterrupcionGlobalPorDefecto,
  crearServidorPolivalentePorDefecto,
  normalizarInterrupcionGlobalEstado,
  normalizarPolivalenteEstado,
  normalizarServicioEstado,
  normalizarSimulacionEstado,
  obtenerServidoresDelServicio,
  serializarConfigParaSimulacion,
  validarConfiguracionCompleta,
} from '../utils/simulationConfigSchema';

const STORAGE_KEY_CONFIG = 'queuelab_config_v2';
const STORAGE_KEY_WELCOME = 'queuelab_welcome_seen_v2';

const leerEstadoInicialPersistido = () => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return {
        simulacion: { ...SIMULACION_POR_DEFECTO },
        servicios: [],
        servidoresPolivalentes: [],
        interrupcionesGlobales: [],
        tieneGuardado: false,
      };
    }

    const raw = window.localStorage.getItem(STORAGE_KEY_CONFIG);
    if (!raw) {
      return {
        simulacion: { ...SIMULACION_POR_DEFECTO },
        servicios: [],
        servidoresPolivalentes: [],
        interrupcionesGlobales: [],
        tieneGuardado: false,
      };
    }

    const parsed = JSON.parse(raw);
    const sim = normalizarSimulacionEstado(parsed.simulacion);
    const unidad = sim.unidad_tiempo;
    return {
      simulacion: sim,
      servicios: Array.isArray(parsed.servicios)
        ? parsed.servicios.map((s) => normalizarServicioEstado(s, unidad))
        : [],
      servidoresPolivalentes: Array.isArray(parsed.servidoresPolivalentes)
        ? parsed.servidoresPolivalentes.map((p, idx) =>
            normalizarPolivalenteEstado(p, idx, unidad)
          )
        : [],
      interrupcionesGlobales: Array.isArray(parsed.interrupcionesGlobales)
        ? parsed.interrupcionesGlobales.map((g) =>
            normalizarInterrupcionGlobalEstado(g, unidad)
          )
        : [],
      tieneGuardado: true,
    };
  } catch {
    return {
      simulacion: { ...SIMULACION_POR_DEFECTO },
      servicios: [],
      servidoresPolivalentes: [],
      interrupcionesGlobales: [],
      tieneGuardado: false,
    };
  }
};

const limpiarReferenciasDeServicio = (servicio, idsServidoresEliminados, servicioIdEliminado) => {
  const nuevasDerivaciones = (servicio.servicios_subsiguientes || []).filter(
    (d) => d.servicio_destino_id !== servicioIdEliminado
  );
  const nuevasInterrupciones = (servicio.interrupciones || []).map((intObj) => ({
    ...intObj,
    servidores_afectados_ids: (intObj.servidores_afectados_ids || []).filter(
      (id) => !idsServidoresEliminados.has(id)
    ),
    servidores_contingencia_ids: (intObj.servidores_contingencia_ids || []).filter(
      (id) => !idsServidoresEliminados.has(id)
    ),
    servidores_suplencia_ids: (intObj.servidores_suplencia_ids || []).filter(
      (id) => !idsServidoresEliminados.has(id)
    ),
  }));

  return {
    ...servicio,
    servicios_subsiguientes: nuevasDerivaciones,
    interrupciones: nuevasInterrupciones,
  };
};

/**
 * Hook centralizado para administrar el estado unificado de la simulación:
 * parámetros globales (unidad de tiempo y capacidad global), servicios,
 * servidores polivalentes, interrupciones globales y validación integral.
 */
export const useSimulationConfig = () => {
  const [estadoInicial] = useState(leerEstadoInicialPersistido);
  const [simulacion, setSimulacion] = useState(estadoInicial.simulacion);
  const [servicios, setServicios] = useState(estadoInicial.servicios);
  const [servidoresPolivalentes, setServidoresPolivalentes] = useState(
    estadoInicial.servidoresPolivalentes
  );
  const [interrupcionesGlobales, setInterrupcionesGlobales] = useState(
    estadoInicial.interrupcionesGlobales
  );
  const [intentoEnvio, setIntentoEnvio] = useState(false);

  const [modalBienvenidaAbierto, setModalBienvenidaAbierto] = useState(() => {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return false;
      const yaVista = window.localStorage.getItem(STORAGE_KEY_WELCOME) === '1';
      return !yaVista && estadoInicial.servicios.length === 0;
    } catch {
      return false;
    }
  });

  // Persistir configuración completa ante cada cambio válido de estructura
  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(
          STORAGE_KEY_CONFIG,
          JSON.stringify({
            simulacion,
            servicios,
            servidoresPolivalentes,
            interrupcionesGlobales,
          })
        );
      }
    } catch {
      // Ignorar errores de cuota/modo privado en localStorage
    }
  }, [simulacion, servicios, servidoresPolivalentes, interrupcionesGlobales]);

  const validacion = useMemo(
    () =>
      validarConfiguracionCompleta(
        simulacion,
        servicios,
        servidoresPolivalentes,
        interrupcionesGlobales
      ),
    [simulacion, servicios, servidoresPolivalentes, interrupcionesGlobales]
  );

  const resumenSistema = useMemo(
    () =>
      calcularResumenSistema(simulacion, servicios, servidoresPolivalentes),
    [simulacion, servicios, servidoresPolivalentes]
  );

  const cambiarUnidadTiempo = useCallback(
    (haciaUnidad) => {
      if (haciaUnidad !== 'horas' && haciaUnidad !== 'minutos') return;
      const convertida = convertirConfigCompletaUnidad(
        {
          simulacion,
          servicios,
          servidoresPolivalentes,
          interrupcionesGlobales,
        },
        haciaUnidad
      );
      setSimulacion(convertida.simulacion);
      setServicios(convertida.servicios);
      setServidoresPolivalentes(convertida.servidoresPolivalentes);
      setInterrupcionesGlobales(convertida.interrupcionesGlobales);
    },
    [simulacion, servicios, servidoresPolivalentes, interrupcionesGlobales]
  );

  const actualizarSimulacion = useCallback(
    (campo, valor) => {
      if (campo === 'unidad_tiempo') {
        cambiarUnidadTiempo(valor);
        return;
      }
      setSimulacion((prev) => ({
        ...prev,
        [campo]: valor,
      }));
    },
    [cambiarUnidadTiempo]
  );

  const actualizarCapacidadGlobal = useCallback((habilitada, capacidad) => {
    setSimulacion((prev) => ({
      ...prev,
      capacidad_global_sistema: {
        habilitada: Boolean(habilitada),
        capacidad:
          capacidad !== undefined
            ? capacidad
            : prev.capacidad_global_sistema?.capacidad ?? 100,
      },
    }));
  }, []);

  const cerrarBienvenida = useCallback(() => {
    setModalBienvenidaAbierto(false);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY_WELCOME, '1');
      }
    } catch {
      // Ignorar errores de localStorage
    }
  }, []);

  /**
   * Carga los 5 servicios de demostración únicamente si la lista está vacía
   * para proteger configuraciones existentes del usuario.
   */
  const cargarDemo = useCallback(() => {
    if (servicios.length > 0) return false;
    setServicios(crearServiciosDemo(simulacion.unidad_tiempo));
    setServidoresPolivalentes([]);
    setInterrupcionesGlobales([]);
    cerrarBienvenida();
    return true;
  }, [servicios.length, simulacion.unidad_tiempo, cerrarBienvenida]);

  const agregarServicio = useCallback(
    (nuevoServicio) => {
      const normalizado = normalizarServicioEstado(
        {
          ...nuevoServicio,
          key:
            nuevoServicio.key ||
            generarServicioKey(nuevoServicio.nombre) ||
            nuevoServicio.id,
        },
        simulacion.unidad_tiempo
      );
      setServicios((prev) => [...prev, normalizado]);
      cerrarBienvenida();
      return normalizado;
    },
    [simulacion.unidad_tiempo, cerrarBienvenida]
  );

  const actualizarServicio = useCallback(
    (servicioActualizado) => {
      const normalizado = normalizarServicioEstado(
        {
          ...servicioActualizado,
          key:
            generarServicioKey(servicioActualizado.nombre) ||
            servicioActualizado.key ||
            servicioActualizado.id,
        },
        simulacion.unidad_tiempo
      );

      const idsColasValidas = new Set(normalizado.colas.map((c) => c.id));
      const idsSolicitudesValidas = new Set(
        (normalizado.tipos_solicitud || []).map((s) => s.id)
      );

      // Actualizar servicio y depurar ruteos colgantes de colas en derivaciones
      setServicios((prev) =>
        prev.map((srv) => {
          if (srv.id === normalizado.id) return normalizado;
          const derivacionesLimpias = (srv.servicios_subsiguientes || []).map(
            (der) => {
              if (der.servicio_destino_id !== normalizado.id) return der;
              const colaDestinoValida = idsColasValidas.has(der.cola_destino_id)
                ? der.cola_destino_id
                : normalizado.colas[0]?.id || '';
              const distColasLimpia = {};
              Object.entries(der.distribucion_colas || {}).forEach(
                ([colaId, pct]) => {
                  if (idsColasValidas.has(colaId)) {
                    distColasLimpia[colaId] = pct;
                  }
                }
              );
              return {
                ...der,
                cola_destino_id: colaDestinoValida,
                distribucion_colas: distColasLimpia,
              };
            }
          );
          return {
            ...srv,
            servicios_subsiguientes: derivacionesLimpias,
          };
        })
      );

      // Depurar colas/solicitudes eliminadas en asignaciones polivalentes
      setServidoresPolivalentes((prev) =>
        prev.map((pol) => ({
          ...pol,
          asignaciones: (pol.asignaciones || []).map((asig) => {
            if (asig.servicio_id !== normalizado.id) return asig;
            return {
              ...asig,
              colas_ids: (asig.colas_ids || []).filter((id) =>
                idsColasValidas.has(id)
              ),
              tipos_solicitud_ids: (asig.tipos_solicitud_ids || []).filter((id) =>
                idsSolicitudesValidas.has(id)
              ),
            };
          }),
        }))
      );
    },
    [simulacion.unidad_tiempo]
  );

  const eliminarServicio = useCallback(
    (servicioId) => {
      const servicioObjetivo = servicios.find((s) => s.id === servicioId);
      const idsServidoresEliminados = new Set(
        obtenerServidoresDelServicio(servicioObjetivo).map((s) => s.id)
      );

      setServicios((prev) =>
        prev
          .filter((s) => s.id !== servicioId)
          .map((s) =>
            limpiarReferenciasDeServicio(
              s,
              idsServidoresEliminados,
              servicioId
            )
          )
      );

      setServidoresPolivalentes((prev) =>
        prev.map((pol) => ({
          ...pol,
          asignaciones: (pol.asignaciones || []).filter(
            (a) => a.servicio_id !== servicioId
          ),
          interrupciones: (pol.interrupciones || []).map((i) => ({
            ...i,
            servicios_afectados_ids: (i.servicios_afectados_ids || []).filter(
              (id) => id !== servicioId
            ),
          })),
        }))
      );

      setInterrupcionesGlobales((prev) =>
        prev.map((g) => ({
          ...g,
          servicios_ids: (g.servicios_ids || []).filter(
            (id) => id !== servicioId
          ),
        }))
      );
    },
    [servicios]
  );

  // CRUD de Servidores Polivalentes
  const agregarPolivalente = useCallback(() => {
    setServidoresPolivalentes((prev) => [
      ...prev,
      crearServidorPolivalentePorDefecto(
        prev.length,
        simulacion.unidad_tiempo
      ),
    ]);
  }, [simulacion.unidad_tiempo]);

  const actualizarPolivalente = useCallback(
    (polActualizado) => {
      const normalizado = normalizarPolivalenteEstado(
        polActualizado,
        0,
        simulacion.unidad_tiempo
      );
      setServidoresPolivalentes((prev) =>
        prev.map((p) => (p.id === normalizado.id ? normalizado : p))
      );
    },
    [simulacion.unidad_tiempo]
  );

  const eliminarPolivalente = useCallback((polId) => {
    setServidoresPolivalentes((prev) => prev.filter((p) => p.id !== polId));
    // Limpiar referencias de suplencia en servicios
    setServicios((prev) =>
      prev.map((srv) => ({
        ...srv,
        interrupciones: (srv.interrupciones || []).map((intObj) => ({
          ...intObj,
          servidores_suplencia_ids: (
            intObj.servidores_suplencia_ids || []
          ).filter((id) => id !== polId),
        })),
      }))
    );
  }, []);

  // CRUD de Interrupciones Globales
  const agregarInterrupcionGlobal = useCallback(
    (customInt = null) => {
      setInterrupcionesGlobales((prev) => [
        ...prev,
        normalizarInterrupcionGlobalEstado(
          customInt ||
            crearInterrupcionGlobalPorDefecto(simulacion.unidad_tiempo, {
              nombre: `Corte general ${prev.length + 1}`,
            }),
          simulacion.unidad_tiempo
        ),
      ]);
    },
    [simulacion.unidad_tiempo]
  );

  const reemplazarInterrupcionesGlobales = useCallback(
    (nuevas = []) => {
      setInterrupcionesGlobales(
        nuevas.map((g) =>
          normalizarInterrupcionGlobalEstado(g, simulacion.unidad_tiempo)
        )
      );
    },
    [simulacion.unidad_tiempo]
  );

  const actualizarInterrupcionGlobal = useCallback(
    (intActualizada) => {
      const normalizada = normalizarInterrupcionGlobalEstado(
        intActualizada,
        simulacion.unidad_tiempo
      );
      setInterrupcionesGlobales((prev) =>
        prev.map((g) => (g.id === normalizada.id ? normalizada : g))
      );
    },
    [simulacion.unidad_tiempo]
  );

  const eliminarInterrupcionGlobal = useCallback((intId) => {
    setInterrupcionesGlobales((prev) => prev.filter((g) => g.id !== intId));
  }, []);

  const prepararEnvio = useCallback(() => {
    setIntentoEnvio(true);
    if (!validacion.valido) {
      return null;
    }
    return serializarConfigParaSimulacion(
      simulacion,
      servicios,
      servidoresPolivalentes,
      interrupcionesGlobales
    );
  }, [
    validacion.valido,
    simulacion,
    servicios,
    servidoresPolivalentes,
    interrupcionesGlobales,
  ]);

  return {
    simulacion,
    servicios,
    servidoresPolivalentes,
    interrupcionesGlobales,
    resumenSistema,
    validacion,
    intentoEnvio,
    modalBienvenidaAbierto,
    actualizarSimulacion,
    cambiarUnidadTiempo,
    actualizarCapacidadGlobal,
    cerrarBienvenida,
    cargarDemo,
    agregarServicio,
    actualizarServicio,
    eliminarServicio,
    agregarPolivalente,
    actualizarPolivalente,
    eliminarPolivalente,
    agregarInterrupcionGlobal,
    reemplazarInterrupcionesGlobales,
    actualizarInterrupcionGlobal,
    eliminarInterrupcionGlobal,
    prepararEnvio,
  };
};
