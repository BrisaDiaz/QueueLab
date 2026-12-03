import { useMemo, useState } from 'react';
import { plantillaConfig } from '../services/config';
import {
  crearServiciosInicialesEstado,
  normalizarServicioEstado,
  serializarConfigParaSimulacion,
  validarConfiguracionCompleta,
} from '../utils/simulationConfigSchema';

const SIMULACION_INICIAL = {
  ...plantillaConfig.simulacion,
  tipo_simulacion: 'filas',
  tiempo_simulacion: 12,
};

/**
 * Hook centralizado para administrar el estado de configuración de la simulación,
 * los servicios estándar/personalizados y la validación previa a la corrida.
 */
export const useSimulationConfig = () => {
  const [simulacion, setSimulacion] = useState(SIMULACION_INICIAL);
  const [servicios, setServicios] = useState(crearServiciosInicialesEstado);
  const [intentoEnvio, setIntentoEnvio] = useState(false);

  const validacion = useMemo(
    () => validarConfiguracionCompleta(simulacion, servicios),
    [simulacion, servicios]
  );

  const resumenSistema = useMemo(() => {
    const serviciosBase = servicios.filter((s) => s.es_inicial).length;
    const personalizados = servicios.length - serviciosBase;
    const servidoresTotales = servicios.reduce(
      (acc, s) => acc + (Number(s.cantidad_de_servidores) || 0),
      0
    );
    const llegadaAgregada = servicios.reduce(
      (acc, s) => acc + (Number(s.tasa_de_llegada) || 0),
      0
    );

    return {
      totalServicios: servicios.length,
      serviciosBase,
      personalizados,
      servidoresTotales,
      llegadaAgregada,
    };
  }, [servicios]);

  const actualizarSimulacion = (campo, valor) => {
    setSimulacion((prev) => ({
      ...prev,
      [campo]: valor,
    }));
  };

  const actualizarServicio = (key, updater) => {
    setServicios((prev) =>
      prev.map((servicio) =>
        servicio.key === key ? updater(servicio) : servicio
      )
    );
  };

  const actualizarCampoBaseServicio = (key, campo, valor) => {
    actualizarServicio(key, (servicio) => {
      const actualizado = {
        ...servicio,
        [campo]: valor,
      };

      // Si baja la cantidad de servidores por debajo de los periódicos configurados, recortar el exceso
      if (campo === 'cantidad_de_servidores') {
        const maxServidores = Math.max(1, Number(valor) || 1);
        const periodicos =
          actualizado.configuracion_especial.servidores_periodicos;
        if (periodicos.length > maxServidores) {
          actualizado.configuracion_especial = {
            ...actualizado.configuracion_especial,
            servidores_periodicos: periodicos.slice(0, maxServidores),
          };
        }
      }

      return actualizado;
    });
  };

  const actualizarConfigEspecial = (key, updater) => {
    actualizarServicio(key, (servicio) => ({
      ...servicio,
      configuracion_especial: updater(servicio.configuracion_especial),
    }));
  };

  const toggleModuloServicio = (key, modulo, habilitado) => {
    actualizarConfigEspecial(key, (esp) => ({
      ...esp,
      [modulo]: habilitado,
    }));
  };

  const agregarServidorPeriodico = (key) => {
    actualizarServicio(key, (servicio) => {
      const maxServidores = Math.max(
        1,
        Number(servicio.cantidad_de_servidores) || 1
      );
      const actuales = servicio.configuracion_especial.servidores_periodicos;
      if (actuales.length >= maxServidores) {
        return servicio;
      }

      const siguienteId =
        actuales.reduce((maxId, s) => Math.max(maxId, s.id), 0) + 1;

      return {
        ...servicio,
        configuracion_especial: {
          ...servicio.configuracion_especial,
          servidores_periodicos: [
            ...actuales,
            {
              id: siguienteId,
              duracion_de_ausencia: 12 / 60,
              intervalo_de_ausencia: 1,
            },
          ],
        },
      };
    });
  };

  const eliminarServidorPeriodico = (key, servidorId) => {
    actualizarConfigEspecial(key, (esp) => {
      if (esp.servidores_periodicos.length <= 1) return esp;
      return {
        ...esp,
        servidores_periodicos: esp.servidores_periodicos.filter(
          (sp) => sp.id !== servidorId
        ),
      };
    });
  };

  const actualizarServidorPeriodico = (key, servidorId, campo, valor) => {
    actualizarConfigEspecial(key, (esp) => ({
      ...esp,
      servidores_periodicos: esp.servidores_periodicos.map((sp) =>
        sp.id === servidorId ? { ...sp, [campo]: valor } : sp
      ),
    }));
  };

  const actualizarPrioridad = (key, campo, valor) => {
    actualizarConfigEspecial(key, (esp) => ({
      ...esp,
      [campo]: valor,
    }));
  };

  const agregarServicioSubsiguiente = (key) => {
    actualizarConfigEspecial(key, (esp) => {
      const actuales = esp.servicios_subsiguientes;
      const siguienteId =
        actuales.reduce((maxId, s) => Math.max(maxId, s.id), 0) + 1;
      return {
        ...esp,
        servicios_subsiguientes: [
          ...actuales,
          { id: siguienteId, servicio: '', porcentaje: 20 },
        ],
      };
    });
  };

  const eliminarServicioSubsiguiente = (key, itemId) => {
    actualizarConfigEspecial(key, (esp) => {
      if (esp.servicios_subsiguientes.length <= 1) return esp;
      return {
        ...esp,
        servicios_subsiguientes: esp.servicios_subsiguientes.filter(
          (item) => item.id !== itemId
        ),
      };
    });
  };

  const actualizarServicioSubsiguiente = (key, itemId, campo, valor) => {
    actualizarConfigEspecial(key, (esp) => ({
      ...esp,
      servicios_subsiguientes: esp.servicios_subsiguientes.map((item) =>
        item.id === itemId ? { ...item, [campo]: valor } : item
      ),
    }));
  };

  const agregarServicioPersonalizado = (nuevoServicio) => {
    const normalizado = normalizarServicioEstado({
      ...nuevoServicio,
      es_inicial: false,
    });
    setServicios((prev) => [...prev, normalizado]);
  };

  const eliminarServicioPersonalizado = (key) => {
    setServicios((prev) =>
      prev
        .filter((s) => s.key !== key)
        .map((s) => ({
          ...s,
          configuracion_especial: {
            ...s.configuracion_especial,
            servicios_subsiguientes:
              s.configuracion_especial.servicios_subsiguientes.map((sub) =>
                sub.servicio === key ? { ...sub, servicio: '' } : sub
              ),
          },
        }))
    );
  };

  const prepararEnvio = () => {
    setIntentoEnvio(true);
    if (!validacion.esValido) {
      return null;
    }
    return serializarConfigParaSimulacion(simulacion, servicios);
  };

  return {
    simulacion,
    servicios,
    resumenSistema,
    validacion,
    intentoEnvio,
    actualizarSimulacion,
    actualizarCampoBaseServicio,
    toggleModuloServicio,
    agregarServidorPeriodico,
    eliminarServidorPeriodico,
    actualizarServidorPeriodico,
    actualizarPrioridad,
    agregarServicioSubsiguiente,
    eliminarServicioSubsiguiente,
    actualizarServicioSubsiguiente,
    agregarServicioPersonalizado,
    eliminarServicioPersonalizado,
    prepararEnvio,
  };
};
