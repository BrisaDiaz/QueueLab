/**
 * Generadores de variables aleatorias para las distribuciones utilizadas
 * en la simulación de eventos discretos.
 */

import { MIN_TIEMPO_POSITIVO } from '../utils/distributions.js';

/**
 * Genera un número pseudoaleatorio uniforme en el intervalo [0, 1).
 * @returns {number} Número aleatorio en [0, 1).
 */
export const generarAleatorio = () => Math.random();

/**
 * Genera una variable aleatoria con distribución Uniforme [min, max).
 * @param {number} min - Límite inferior (inclusive).
 * @param {number} max - Límite superior (exclusivo).
 * @returns {{ value: number, rnd: number }} Valor generado y número aleatorio base.
 */
export const generadorUniforme = (min, max) => {
  const rnd = generarAleatorio();
  const value = min + rnd * (max - min);
  return { value, rnd };
};

/**
 * Genera una variable aleatoria con distribución Exponencial Negativa.
 * @param {number} lambda - Tasa de ocurrencia (1 / media). Debe ser mayor que 0.
 * @returns {{ value: number, rnd: number }} Valor generado y número aleatorio base.
 */
export const generadorExponencial = (lambda) => {
  const rnd = generarAleatorio();
  // Transformada inversa: -ln(1 - rnd) / lambda
  const value = -Math.log(1 - rnd) / lambda;
  return { value, rnd };
};

/**
 * Genera una variable aleatoria con distribución Poisson mediante
 * el algoritmo iterativo de la transformada inversa.
 * @param {number} lambda - Tasa media de eventos en el intervalo.
 * @returns {{ value: number, rnd: number }} Entero generado y último número aleatorio usado.
 */
export const generadorPoisson = (lambda) => {
  let producto = 1;
  let ocurrencias = -1;
  const umbral = Math.exp(-lambda);
  let rnd = 0;

  do {
    rnd = generarAleatorio();
    producto *= rnd;
    ocurrencias += 1;
  } while (producto >= umbral);

  return { value: ocurrencias, rnd };
};

/**
 * Genera una variable aleatoria con distribución Normal mediante Box-Muller.
 * Trunca cualquier resultado <= 0 al mínimo positivo configurado (Regla #7).
 * @param {number} media - Media (μ) de la distribución.
 * @param {number} desviacionEstandar - Desviación estándar (σ) de la distribución.
 * @returns {{ value: number, rnd1: number, rnd2: number, rnd: number }} Valor truncado y aleatorios base.
 */
export const generadorNormal = (media, desviacionEstandar) => {
  const rnd1 = generarAleatorio();
  const rnd2 = generarAleatorio();

  const radio = Math.sqrt(-2 * Math.log(1 - rnd1));
  const angulo = 2 * Math.PI * rnd2;
  const z1 = radio * Math.cos(angulo);

  const raw = media + desviacionEstandar * z1;
  const value = Math.max(MIN_TIEMPO_POSITIVO, raw);
  return { value, rnd1, rnd2, rnd: rnd1 };
};

/**
 * Despacha la generación de un tiempo continuo positivo según la configuración
 * `{ distribucion, params }` (siempre en horas dentro del motor).
 * @param {object} distConfig - Configuración de distribución.
 * @returns {{ value: number, rnd: number|null }} Tiempo generado y RND asociado.
 */
export const generarTiempoContinuo = (distConfig) => {
  if (!distConfig || distConfig.distribucion === 'ninguna') {
    return { value: 0, rnd: null };
  }

  const { distribucion, params = {} } = distConfig;

  switch (distribucion) {
    case 'uniforme': {
      const min = Math.max(MIN_TIEMPO_POSITIVO, Number(params.min) || MIN_TIEMPO_POSITIVO);
      const max = Math.max(min + MIN_TIEMPO_POSITIVO, Number(params.max) || min * 1.5);
      return generadorUniforme(min, max);
    }
    case 'normal': {
      const media = Math.max(MIN_TIEMPO_POSITIVO, Number(params.media) || 0.1);
      const desv = Math.max(MIN_TIEMPO_POSITIVO, Number(params.desviacion) || 0.02);
      return generadorNormal(media, desv);
    }
    case 'constante': {
      const valor = Math.max(MIN_TIEMPO_POSITIVO, Number(params.valor) || 0.1);
      return { value: valor, rnd: null };
    }
    case 'exponencial':
    default: {
      const media = Math.max(MIN_TIEMPO_POSITIVO, Number(params.media) || 0.1);
      return generadorExponencial(1 / media);
    }
  }
};
