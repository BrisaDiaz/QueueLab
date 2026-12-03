import { useState } from 'react';
import {
  obtenerNombreServicio,
  serviciosIniciales,
} from '../../services/config';
import {
  formatearEntero,
  obtenerClasesBadgeOcupacion,
  obtenerIconoServicio,
} from '../../utils/serviceUiConfig';
import { formatHoursToHHMMSS } from '../../utils/timeFormatter';

const formatNombre = (serviceKey, configuracion) =>
  configuracion?.servicios?.[serviceKey]?.nombre ||
  obtenerNombreServicio(serviceKey);

const formatDiff = (value, isDecreaseGood = false) => {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return {
      text: 'N/A',
      badgeClass: 'bg-light-surface-container text-light-on-surface-variant',
    };
  }

  const absText = `${Math.abs(value).toFixed(1)}%`;
  if (value > 0) {
    return {
      text: `↑ ${absText}`,
      badgeClass: isDecreaseGood
        ? 'bg-light-error-container text-light-on-error-container'
        : 'bg-success-container text-on-success-container',
    };
  }
  if (value < 0) {
    return {
      text: `↓ ${absText}`,
      badgeClass: isDecreaseGood
        ? 'bg-success-container text-on-success-container'
        : 'bg-light-error-container text-light-on-error-container',
    };
  }
  return {
    text: `= ${absText}`,
    badgeClass: 'bg-light-surface-container text-light-on-surface-variant',
  };
};

function ServiceMetricsCard({ serviceKey, data, configuracion }) {
  const [tab, setTab] = useState('general');
  const esPersonalizado = !serviciosIniciales.includes(serviceKey);
  const tienePrioridad = Boolean(
    data.colas?.con_prioridad || data.colas?.sin_prioridad
  );
  const ocupacion = data.porcentaje_de_ocupacion || 0;
  const nombre = formatNombre(serviceKey, configuracion);

  return (
    <article
      className={`group h-full bg-light-surface-container-lowest border-[1.5px] border-light-outline-variant hover:border-light-primary transition-colors duration-state-change rounded p-gutter-xl flex flex-col gap-gutter-lg ${
        tienePrioridad
          ? 'shadow-[0_4px_14px_rgba(0,67,82,0.08),inset_0_1px_0_rgba(255,255,255,0.9)]'
          : 'shadow-[0_2px_6px_rgba(0,67,82,0.05),inset_0_1px_0_rgba(255,255,255,0.9)]'
      }`}
    >
      <header className='flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-surface-container-high pb-gutter-md'>
        <div className='flex items-center gap-gutter-md'>
          <div
            className={`w-9 h-9 rounded transition-colors duration-state-change flex items-center justify-center shrink-0 ${
              esPersonalizado
                ? 'bg-light-secondary-container text-light-on-secondary-container group-hover:bg-light-secondary group-hover:text-light-on-secondary'
                : 'bg-light-primary-tint text-light-on-primary-tint group-hover:bg-light-primary group-hover:text-light-on-primary'
            }`}
          >
            <span
              className='material-symbols-outlined text-[20px]'
              aria-hidden='true'
            >
              {obtenerIconoServicio(serviceKey, esPersonalizado)}
            </span>
          </div>
          <div className='flex flex-wrap items-center gap-gutter-sm'>
            <h3 className='font-title text-title-md text-light-on-surface'>
              {nombre}
            </h3>
            {esPersonalizado && (
              <span
                role='status'
                className='inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container border border-light-secondary/20'
              >
                <span className='font-label text-label-sm'>Personalizado</span>
              </span>
            )}
          </div>
        </div>
      </header>

      {tienePrioridad ? (
        <div className='flex flex-col gap-gutter-md'>
          <div
            role='tablist'
            aria-label={`Desglose de colas en ${nombre}`}
            className='grid grid-cols-3 p-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant gap-gutter-xs'
          >
            {[
              { key: 'general', label: 'General' },
              { key: 'con_prioridad', label: 'Con prioridad' },
              { key: 'sin_prioridad', label: 'Sin prioridad' },
            ].map((item) => (
              <button
                key={item.key}
                role='tab'
                type='button'
                aria-selected={tab === item.key}
                onClick={() => setTab(item.key)}
                className={`px-gutter-sm py-gutter-xs rounded-sm transition-colors duration-state-change ${
                  tab === item.key
                    ? 'bg-light-surface-container-lowest text-light-primary shadow-sm border border-light-outline-variant/80'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <span className='font-label text-label-md'>{item.label}</span>
              </button>
            ))}
          </div>

          {tab === 'general' && (
            <dl className='grid grid-cols-2 sm:grid-cols-3 gap-gutter-md'>
              <div className='bg-light-surface-container-low border border-light-outline-variant/60 rounded p-gutter-md flex flex-col gap-1'>
                <dt className='font-body text-body-sm text-light-on-surface-variant'>
                  Clientes atendidos
                </dt>
                <dd className='font-mono text-mono-lg tabular-nums text-light-on-surface'>
                  {formatearEntero(data.clientes_atendidos || 0)}
                </dd>
              </div>
              <div className='bg-light-surface-container-low border border-light-outline-variant/60 rounded p-gutter-md flex flex-col gap-1'>
                <dt className='font-body text-body-sm text-light-on-surface-variant'>
                  No atendidos
                </dt>
                <dd
                  className={`font-mono text-mono-lg tabular-nums ${
                    (data.clientes_no_atendidos || 0) > 0
                      ? 'text-light-error'
                      : 'text-success'
                  }`}
                >
                  {formatearEntero(data.clientes_no_atendidos || 0)}
                </dd>
              </div>
              <div className='bg-light-surface-container-low border border-light-outline-variant/60 rounded p-gutter-md flex flex-col gap-1'>
                <dt className='font-body text-body-sm text-light-on-surface-variant'>
                  Ocupación
                </dt>
                <dd className='font-mono text-mono-lg tabular-nums text-light-on-surface'>
                  {ocupacion.toFixed(1)}%
                </dd>
              </div>
              <div className='bg-light-surface-container-low border border-light-outline-variant/60 rounded p-gutter-md flex flex-col gap-1 col-span-2 sm:col-span-3'>
                <dt className='font-body text-body-sm text-light-on-surface-variant'>
                  Tiempo de espera promedio
                </dt>
                <dd className='font-mono text-mono-lg tabular-nums text-light-on-surface'>
                  {formatHoursToHHMMSS(data.tiempo_promedio_de_espera)}
                </dd>
              </div>
            </dl>
          )}

          {(tab === 'con_prioridad' || tab === 'sin_prioridad') &&
            data.colas?.[tab] && (
              <dl className='grid grid-cols-2 sm:grid-cols-3 gap-gutter-md'>
                <div className='bg-light-surface-container-low border border-light-outline-variant/60 rounded p-gutter-md flex flex-col gap-1'>
                  <dt className='font-body text-body-sm text-light-on-surface-variant'>
                    Clientes atendidos
                  </dt>
                  <dd className='font-mono text-mono-lg tabular-nums text-light-on-surface'>
                    {formatearEntero(data.colas[tab].clientes_atendidos || 0)}
                  </dd>
                </div>
                <div className='bg-light-surface-container-low border border-light-outline-variant/60 rounded p-gutter-md flex flex-col gap-1'>
                  <dt className='font-body text-body-sm text-light-on-surface-variant'>
                    No atendidos
                  </dt>
                  <dd
                    className={`font-mono text-mono-lg tabular-nums ${
                      (data.colas[tab].clientes_no_atendidos || 0) > 0
                        ? 'text-light-error'
                        : 'text-success'
                    }`}
                  >
                    {formatearEntero(
                      data.colas[tab].clientes_no_atendidos || 0,
                    )}
                  </dd>
                </div>
                <div className='bg-light-surface-container-low border border-light-outline-variant/60 rounded p-gutter-md flex flex-col gap-1'>
                  <dt className='font-body text-body-sm text-light-on-surface-variant'>
                    Cola máxima
                  </dt>
                  <dd className='font-mono text-mono-lg tabular-nums text-light-on-surface'>
                    {formatearEntero(data.colas[tab].longitud_maxima || 0)}
                  </dd>
                </div>
                <div className='bg-light-surface-container-low border border-light-outline-variant/60 rounded p-gutter-md flex flex-col gap-1 col-span-2 sm:col-span-3'>
                  <dt className='font-body text-body-sm text-light-on-surface-variant'>
                    Tiempo de espera promedio (
                    {tab === 'con_prioridad'
                      ? 'con prioridad'
                      : 'sin prioridad'}
                    )
                  </dt>
                  <dd
                    className={`font-mono text-mono-lg tabular-nums ${
                      tab === 'con_prioridad'
                        ? 'text-light-primary'
                        : 'text-light-on-surface'
                    }`}
                  >
                    {formatHoursToHHMMSS(
                      data.colas[tab].tiempo_promedio_de_espera,
                    )}
                  </dd>
                </div>
              </dl>
            )}
        </div>
      ) : (
        <dl className='grid grid-cols-2 sm:grid-cols-3 gap-gutter-md'>
          <div className='bg-light-surface-container-low border border-light-outline-variant/60 rounded p-gutter-md flex flex-col gap-1'>
            <dt className='font-body text-body-sm text-light-on-surface-variant'>
              Clientes atendidos
            </dt>
            <dd className='font-mono text-mono-lg tabular-nums text-light-on-surface'>
              {formatearEntero(data.clientes_atendidos || 0)}
            </dd>
          </div>
          <div className='bg-light-surface-container-low border border-light-outline-variant/60 rounded p-gutter-md flex flex-col gap-1'>
            <dt className='font-body text-body-sm text-light-on-surface-variant'>
              No atendidos
            </dt>
            <dd
              className={`font-mono text-mono-lg tabular-nums ${
                (data.clientes_no_atendidos || 0) > 0
                  ? 'text-light-error'
                  : 'text-success'
              }`}
            >
              {formatearEntero(data.clientes_no_atendidos || 0)}
            </dd>
          </div>
          <div className='bg-light-surface-container-low border border-light-outline-variant/60 rounded p-gutter-md flex flex-col gap-1'>
            <dt className='font-body text-body-sm text-light-on-surface-variant'>
              Cola máxima
            </dt>
            <dd className='font-mono text-mono-lg tabular-nums text-light-on-surface'>
              {formatearEntero(data.colas?.principal?.longitud_maxima || 0)}
            </dd>
          </div>
          <div className='bg-light-surface-container-low border border-light-outline-variant/60 rounded p-gutter-md flex flex-col gap-1 col-span-2'>
            <dt className='font-body text-body-sm text-light-on-surface-variant'>
              Tiempo de espera promedio
            </dt>
            <dd className='font-mono text-mono-lg tabular-nums text-light-on-surface'>
              {formatHoursToHHMMSS(data.tiempo_promedio_de_espera)}
            </dd>
          </div>

          <div className='bg-light-surface-container-low border border-light-outline-variant/60 rounded p-gutter-md flex flex-col gap-1'>
            <dt className='font-body text-body-sm text-light-on-surface-variant'>
              Ocupación
            </dt>
            <dd className='font-mono text-mono-lg tabular-nums text-light-on-surface'>
              {ocupacion.toFixed(1)}%
            </dd>
          </div>
        </dl>
      )}
    </article>
  );
}

function ComparisonScenarioBox({ titulo, badgeText, esPersonalizado, data }) {
  const maxCola =
    data.colas?.principal?.longitud_maxima ??
    Math.max(
      data.colas?.con_prioridad?.longitud_maxima || 0,
      data.colas?.sin_prioridad?.longitud_maxima || 0
    );

  return (
    <div className='bg-light-surface-container-low border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md'>
      <div className='flex items-center justify-between gap-gutter-sm'>
        <h3 className='font-title text-title-md text-light-on-surface'>
          {titulo}
        </h3>
        <span
          role='status'
          className={`inline-flex items-center px-gutter-sm py-0.5 rounded-full border shrink-0 ${
            esPersonalizado
              ? 'bg-light-secondary-container text-light-on-secondary-container border-light-secondary/20'
              : 'bg-light-primary-tint text-light-on-primary-tint border-light-primary/20'
          }`}
        >
          <span className='font-label text-label-sm'>{badgeText}</span>
        </span>
      </div>

      <dl className='grid grid-cols-2 sm:grid-cols-3 gap-gutter-sm'>
        <div className='bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-sm p-gutter-md flex flex-col gap-0.5'>
          <dt className='font-body text-body-sm text-light-on-surface-variant'>
            Atendidos
          </dt>
          <dd className='font-mono text-mono-lg tabular-nums text-light-on-surface'>
            {formatearEntero(data.clientes_atendidos || 0)}
          </dd>
        </div>
        <div className='bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-sm p-gutter-md flex flex-col gap-0.5'>
          <dt className='font-body text-body-sm text-light-on-surface-variant'>
            No atendidos
          </dt>
          <dd className='font-mono text-mono-lg tabular-nums text-light-on-surface'>
            {formatearEntero(data.clientes_no_atendidos || 0)}
          </dd>
        </div>
        <div className='bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-sm p-gutter-md flex flex-col gap-0.5'>
          <dt className='font-body text-body-sm text-light-on-surface-variant'>
            Cola máxima
          </dt>
          <dd className='font-mono text-mono-lg tabular-nums text-light-on-surface'>
            {formatearEntero(maxCola)}
          </dd>
        </div>
        <div className='bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-sm p-gutter-md flex flex-col gap-0.5 col-span-2 sm:col-span-2'>
          <dt className='font-body text-body-sm text-light-on-surface-variant'>
            Espera promedio
          </dt>
          <dd className='font-mono text-mono-md tabular-nums text-light-on-surface'>
            {formatHoursToHHMMSS(data.tiempo_promedio_de_espera)}
          </dd>
        </div>
        <div className='bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-sm p-gutter-md flex flex-col gap-0.5'>
          <dt className='font-body text-body-sm text-light-on-surface-variant'>
            Ocupación
          </dt>
          <dd className='font-mono text-mono-md tabular-nums text-light-on-surface'>
            {(data.porcentaje_de_ocupacion || 0).toFixed(1)}%
          </dd>
        </div>
      </dl>
    </div>
  );
}

function DifferencePill({ label, value, isDecreaseGood }) {
  const { text, badgeClass } = formatDiff(value, isDecreaseGood);
  return (
    <div className='bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-sm p-gutter-md flex items-center justify-between gap-gutter-sm'>
      <span className='font-body text-body-sm text-light-on-surface-variant'>
        {label}
      </span>
      <span
        className={`inline-flex items-center gap-0.5 px-gutter-sm py-0.5 rounded-full font-mono text-label-sm tabular-nums shrink-0 ${badgeClass}`}
      >
        {text}
      </span>
    </div>
  );
}

/**
 * Vista de resultados globales, métricas individuales por servicio
 * y análisis comparativo respecto a servicios de referencia.
 */
export default function ResultadosView({
  resultados,
  configuracion,
  filasSimuladasCount,
}) {
  const metricas = resultados?.metricas;
  if (!metricas) return null;

  const servicios = Object.entries(metricas.servicios || {});
  const serviciosPersonalizados = servicios.filter(
    ([key]) => !serviciosIniciales.includes(key)
  );
  const serviciosBaseCount = servicios.length - serviciosPersonalizados.length;

  const comparativasActivas = serviciosPersonalizados.filter(([key]) => {
    const baseKey = configuracion?.servicios_personalizados?.find(
      (s) => s.key === key
    )?.servicio_base;
    return baseKey && metricas.servicios[baseKey];
  });

  const max = metricas.valores_maximos;

  return (
    <main className='flex-1 w-full max-w-[1360px] mx-auto px-page-margin py-gutter-xl flex flex-col gap-section'>
      {/* Sección 1: Métricas del sistema */}
      <section
        aria-labelledby='system-metrics-heading'
        className='flex flex-col gap-gutter-lg'
      >
        <div className='flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-md'>
          <div>
            <h2
              id='system-metrics-heading'
              className='font-headline text-headline-md text-light-on-surface'
            >
              Métricas del sistema
            </h2>
            <p className='font-body text-body-md text-light-on-surface-variant'>
              Indicadores globales consolidados tras completar la corrida de
              simulación.
            </p>
          </div>
          <span
            role='status'
            className='inline-flex items-center gap-gutter-xs px-gutter-sm py-0.5 rounded-full bg-light-primary-tint text-light-on-primary-tint border border-light-primary/20 self-start sm:self-auto shrink-0'
          >
            <span
              className='material-symbols-outlined text-[14px]'
              aria-hidden='true'
            >
              check_circle
            </span>
            <span className='font-label text-label-sm'>
              {formatearEntero(filasSimuladasCount)} filas simuladas
            </span>
          </span>
        </div>

        <div className='grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-gutter-md items-stretch'>
          {/* Hero Telemetry Card */}
          <article className='h-full bg-light-primary text-light-on-primary border-[1.5px] border-light-primary rounded p-gutter-lg shadow-[0_4px_14px_rgba(0,67,82,0.16),inset_0_1px_0_rgba(255,255,255,0.15)] flex flex-col justify-between gap-gutter-lg'>
            <div className='flex items-center justify-between gap-gutter-sm'>
              <span className='font-label text-label-md text-light-on-primary/90'>
                Tiempo total simulado
              </span>
              <div className='w-8 h-8 rounded bg-light-primary-container text-light-on-primary flex items-center justify-center shrink-0 border border-light-on-primary/15'>
                <span
                  className='material-symbols-outlined text-[18px]'
                  aria-hidden='true'
                >
                  schedule
                </span>
              </div>
            </div>

            <div className='flex flex-col gap-gutter-xs'>
              <span className='font-mono text-display-lg tabular-nums text-light-on-primary'>
                {formatHoursToHHMMSS(metricas.tiempo_simulacion)}
              </span>
              <span className='font-body text-body-sm text-light-on-primary/80'>
                Duración total de la corrida
              </span>
            </div>

            <div className='pt-gutter-md border-t border-light-on-primary/15 flex items-center justify-between gap-gutter-sm'>
              <span className='font-body text-body-sm text-light-on-primary/85'>
                Servicios analizados
              </span>
              <span className='font-mono text-mono-md tabular-nums text-light-on-primary'>
                {servicios.length}{' '}
                <span className='text-body-sm font-body text-light-on-primary/75'>
                  ({serviciosPersonalizados.length} pers.)
                </span>
              </span>
            </div>
          </article>

          {/* Grid compacto 3x2 */}
          <div className='grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-gutter-md items-stretch'>
            <article className='group h-full bg-light-surface-container-lowest border-[1.5px] border-light-outline-variant hover:border-light-primary transition-colors duration-state-change rounded p-gutter-lg shadow-[0_2px_8px_rgba(0,67,82,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] flex flex-col justify-between gap-gutter-sm'>
              <div className='flex items-center justify-between gap-gutter-sm'>
                <span className='font-label text-label-md text-light-on-surface-variant'>
                  Mayor ocupación
                </span>
                <span className='w-7 h-7 rounded bg-warning-container text-on-warning-container group-hover:bg-warning group-hover:text-on-warning transition-colors duration-state-change flex items-center justify-center shrink-0'>
                  <span
                    className='material-symbols-outlined text-[16px]'
                    aria-hidden='true'
                  >
                    speed
                  </span>
                </span>
              </div>
              <div className='flex flex-col gap-0.5'>
                <span className='font-mono text-headline-lg tabular-nums text-light-on-surface'>
                  {max.porcentaje_de_ocupacion.valor.toFixed(1)}%
                </span>
                <span className='font-body text-body-sm text-light-on-surface-variant'>
                  {formatNombre(
                    max.porcentaje_de_ocupacion.servicio,
                    configuracion
                  ) || '-'}
                </span>
              </div>
            </article>

            <article className='group h-full bg-light-surface-container-lowest border-[1.5px] border-light-outline-variant hover:border-light-primary transition-colors duration-state-change rounded p-gutter-lg shadow-[0_2px_8px_rgba(0,67,82,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] flex flex-col justify-between gap-gutter-sm'>
              <div className='flex items-center justify-between gap-gutter-sm'>
                <span className='font-label text-label-md text-light-on-surface-variant'>
                  Mayor espera promedio
                </span>
                <span className='w-7 h-7 rounded bg-light-error-container text-light-on-error-container group-hover:bg-light-error group-hover:text-light-on-error transition-colors duration-state-change flex items-center justify-center shrink-0'>
                  <span
                    className='material-symbols-outlined text-[16px]'
                    aria-hidden='true'
                  >
                    hourglass_top
                  </span>
                </span>
              </div>
              <div className='flex flex-col gap-0.5'>
                <span className='font-mono text-headline-lg tabular-nums text-light-on-surface'>
                  {formatHoursToHHMMSS(max.tiempo_de_espera.valor)}
                </span>
                <span className='font-body text-body-sm text-light-on-surface-variant'>
                  {formatNombre(max.tiempo_de_espera.servicio, configuracion) ||
                    '-'}
                </span>
              </div>
            </article>

            <article className='group h-full bg-light-surface-container-lowest border-[1.5px] border-light-outline-variant hover:border-light-primary transition-colors duration-state-change rounded p-gutter-lg shadow-[0_2px_8px_rgba(0,67,82,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] flex flex-col justify-between gap-gutter-sm'>
              <div className='flex items-center justify-between gap-gutter-sm'>
                <span className='font-label text-label-md text-light-on-surface-variant'>
                  Servicios analizados
                </span>
                <span className='w-7 h-7 rounded bg-success-container text-on-success-container group-hover:bg-success group-hover:text-on-success transition-colors duration-state-change flex items-center justify-center shrink-0'>
                  <span
                    className='material-symbols-outlined text-[16px]'
                    aria-hidden='true'
                  >
                    hub
                  </span>
                </span>
              </div>
              <div className='flex flex-col gap-0.5'>
                <span className='font-mono text-headline-lg tabular-nums text-light-on-surface'>
                  {servicios.length}
                </span>
                <span className='font-body text-body-sm text-light-on-surface-variant'>
                  {serviciosBaseCount} base · {serviciosPersonalizados.length}{' '}
                  {serviciosPersonalizados.length === 1
                    ? 'personalizado'
                    : 'personalizados'}
                </span>
              </div>
            </article>

            <article className='group h-full bg-light-surface-container-lowest border-[1.5px] border-light-outline-variant hover:border-light-primary transition-colors duration-state-change rounded p-gutter-lg shadow-[0_2px_8px_rgba(0,67,82,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] flex flex-col justify-between gap-gutter-sm'>
              <div className='flex items-center justify-between gap-gutter-sm'>
                <span className='font-label text-label-md text-light-on-surface-variant'>
                  Cola máxima
                </span>
                <span className='w-7 h-7 rounded bg-light-error-container text-light-on-error-container group-hover:bg-light-error group-hover:text-light-on-error transition-colors duration-state-change flex items-center justify-center shrink-0'>
                  <span
                    className='material-symbols-outlined text-[16px]'
                    aria-hidden='true'
                  >
                    groups
                  </span>
                </span>
              </div>
              <div className='flex flex-col gap-0.5'>
                <span className='font-mono text-headline-lg tabular-nums text-light-on-surface'>
                  {formatearEntero(max.maxima_cola.valor)}
                </span>
                <span className='font-body text-body-sm text-light-on-surface-variant'>
                  {formatNombre(max.maxima_cola.servicio, configuracion) || '-'}
                </span>
              </div>
            </article>

            <article className='group h-full bg-light-surface-container-lowest border-[1.5px] border-light-outline-variant hover:border-light-primary transition-colors duration-state-change rounded p-gutter-lg shadow-[0_2px_8px_rgba(0,67,82,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] flex flex-col justify-between gap-gutter-sm'>
              <div className='flex items-center justify-between gap-gutter-sm'>
                <span className='font-label text-label-md text-light-on-surface-variant'>
                  Clientes no atendidos
                </span>
                <span className='w-7 h-7 rounded bg-light-error-container text-light-on-error-container group-hover:bg-light-error group-hover:text-light-on-error transition-colors duration-state-change flex items-center justify-center shrink-0'>
                  <span
                    className='material-symbols-outlined text-[16px]'
                    aria-hidden='true'
                  >
                    person_off
                  </span>
                </span>
              </div>
              <div className='flex flex-col gap-0.5'>
                <span className='font-mono text-headline-lg tabular-nums text-light-error'>
                  {formatearEntero(max.clientes_no_atendidos.valor)}
                </span>
                <span className='font-body text-body-sm text-light-on-surface-variant'>
                  {formatNombre(
                    max.clientes_no_atendidos.servicio,
                    configuracion
                  ) || '-'}
                </span>
              </div>
            </article>

            <article className='group h-full bg-light-surface-container-lowest border-[1.5px] border-light-outline-variant hover:border-light-primary transition-colors duration-state-change rounded p-gutter-lg shadow-[0_2px_8px_rgba(0,67,82,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] flex flex-col justify-between gap-gutter-sm'>
              <div className='flex items-center justify-between gap-gutter-sm'>
                <span className='font-label text-label-md text-light-on-surface-variant'>
                  Atendidos (pico)
                </span>
                <span className='w-7 h-7 rounded bg-success-container text-on-success-container group-hover:bg-success group-hover:text-on-success transition-colors duration-state-change flex items-center justify-center shrink-0'>
                  <span
                    className='material-symbols-outlined text-[16px]'
                    aria-hidden='true'
                  >
                    person_check
                  </span>
                </span>
              </div>
              <div className='flex flex-col gap-0.5'>
                <span className='font-mono text-headline-lg tabular-nums text-light-on-surface'>
                  {formatearEntero(max.clientes_atendidos.valor)}
                </span>
                <span className='font-body text-body-sm text-light-on-surface-variant'>
                  {formatNombre(
                    max.clientes_atendidos.servicio,
                    configuracion
                  ) || '-'}
                </span>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Sección 2: Métricas de servicios */}
      <section
        aria-labelledby='service-metrics-heading'
        className='flex flex-col gap-gutter-lg'
      >
        <div className='flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-md'>
          <div>
            <h2
              id='service-metrics-heading'
              className='font-headline text-headline-md text-light-on-surface'
            >
              Métricas de servicios
            </h2>
            <p className='font-body text-body-md text-light-on-surface-variant'>
              Desempeño individual por ventanilla, incluyendo desglose de colas
              con prioridad.
            </p>
          </div>
          <span className='font-label text-label-md text-light-on-surface-variant shrink-0'>
            {servicios.length} servicios evaluados
          </span>
        </div>

        <div className='grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-stretch'>
          {servicios.map(([key, data]) => (
            <ServiceMetricsCard
              key={key}
              serviceKey={key}
              data={data}
              configuracion={configuracion}
            />
          ))}
        </div>
      </section>

      {/* Sección 3: Análisis comparativo */}
      {comparativasActivas.length > 0 && (
        <section
          aria-labelledby='comparative-heading'
          className='flex flex-col gap-gutter-lg'
        >
          <div className='flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-md'>
            <div>
              <h2
                id='comparative-heading'
                className='font-headline text-headline-md text-light-on-surface'
              >
                Análisis comparativo
              </h2>
              <p className='font-body text-body-md text-light-on-surface-variant'>
                Contraste directo entre el escenario personalizado y el servicio
                de referencia.
              </p>
            </div>
            <span className='font-label text-label-md text-light-secondary shrink-0'>
              {comparativasActivas.length}{' '}
              {comparativasActivas.length === 1
                ? 'comparativa activa'
                : 'comparativas activas'}
            </span>
          </div>

          {comparativasActivas.map(([serviceKey, data]) => {
            const baseKey = configuracion?.servicios_personalizados?.find(
              (s) => s.key === serviceKey
            )?.servicio_base;
            const dataBase = baseKey ? metricas.servicios[baseKey] : null;
            const diffs = metricas.analisis_comparativos?.[serviceKey];
            if (!dataBase || !diffs) return null;

            const colaMaxDiff = diffs.colas?.principal?.longitud_maxima;

            return (
              <article
                key={serviceKey}
                className='bg-light-surface-container-lowest border-[1.5px] border-light-outline-variant rounded p-gutter-xl shadow-[0_2px_6px_rgba(0,67,82,0.05),inset_0_1px_0_rgba(255,255,255,0.9)] flex flex-col gap-gutter-xl'
              >
                <div className='grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-gutter-lg items-center'>
                  <ComparisonScenarioBox
                    titulo={formatNombre(serviceKey, configuracion)}
                    badgeText='Personalizado'
                    esPersonalizado
                    data={data}
                  />

                  <div className='flex items-center justify-center'>
                    <span className='inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-primary text-light-on-primary font-headline text-label-md shadow-sm'>
                      VS
                    </span>
                  </div>

                  <ComparisonScenarioBox
                    titulo={formatNombre(baseKey, configuracion)}
                    badgeText='Referencia'
                    esPersonalizado={false}
                    data={dataBase}
                  />
                </div>

                <div className='bg-light-surface-container-low border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md'>
                  <div className='flex items-center gap-gutter-sm'>
                    <span
                      className='material-symbols-outlined text-[18px] text-light-primary'
                      aria-hidden='true'
                    >
                      monitoring
                    </span>
                    <h4 className='font-label text-label-lg text-light-on-surface'>
                      Análisis de diferencias
                    </h4>
                  </div>

                  <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-md'>
                    <DifferencePill
                      label='Clientes atendidos'
                      value={diffs.clientes_atendidos}
                      isDecreaseGood={false}
                    />
                    <DifferencePill
                      label='No atendidos'
                      value={diffs.clientes_no_atendidos}
                      isDecreaseGood
                    />
                    <DifferencePill
                      label='Espera promedio'
                      value={diffs.tiempo_promedio_de_espera}
                      isDecreaseGood
                    />
                    <DifferencePill
                      label='Ocupación'
                      value={diffs.porcentaje_de_ocupacion}
                      isDecreaseGood={false}
                    />
                    {colaMaxDiff !== undefined && (
                      <DifferencePill
                        label='Cola máxima'
                        value={colaMaxDiff}
                        isDecreaseGood
                      />
                    )}
                  </div>

                  {diffs.colas?.con_prioridad && diffs.colas?.sin_prioridad && (
                    <div className='grid grid-cols-1 lg:grid-cols-2 gap-gutter-md pt-gutter-sm border-t border-light-outline-variant/60'>
                      {[
                        {
                          key: 'con_prioridad',
                          titulo: 'Cola con prioridad',
                          dataCola: diffs.colas.con_prioridad,
                        },
                        {
                          key: 'sin_prioridad',
                          titulo: 'Cola sin prioridad',
                          dataCola: diffs.colas.sin_prioridad,
                        },
                      ].map((grupo) => (
                        <div
                          key={grupo.key}
                          className='flex flex-col gap-gutter-sm'
                        >
                          <span className='font-label text-label-md text-light-on-surface'>
                            {grupo.titulo}
                          </span>
                          <div className='grid grid-cols-2 gap-gutter-sm'>
                            <DifferencePill
                              label='Atendidos'
                              value={grupo.dataCola.clientes_atendidos}
                              isDecreaseGood={false}
                            />
                            <DifferencePill
                              label='No atendidos'
                              value={grupo.dataCola.clientes_no_atendidos}
                              isDecreaseGood
                            />
                            <DifferencePill
                              label='Espera promedio'
                              value={grupo.dataCola.tiempo_promedio_de_espera}
                              isDecreaseGood
                            />
                            <DifferencePill
                              label='Cola máxima'
                              value={grupo.dataCola.longitud_maxima}
                              isDecreaseGood
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}
