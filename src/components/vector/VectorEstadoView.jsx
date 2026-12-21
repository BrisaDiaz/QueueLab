import { useEffect, useMemo, useState } from 'react';

const FILAS_POR_PAGINA = 50;
const COLUMNAS_FIJAS = ['simulacion', 'evento', 'reloj'];

const filtrarCabecerasPorDisconformidad = (headers, mostrarDisconformidad) =>
  headers
    .filter((h) => mostrarDisconformidad || !h.esColumnaDisconformidad)
    .map((h) => {
      const nested = h.subheaders || h.headers;
      if (Array.isArray(nested) && nested.length > 0) {
        return {
          ...h,
          subheaders: filtrarCabecerasPorDisconformidad(
            nested,
            mostrarDisconformidad
          ),
        };
      }
      return h;
    });

const calculateTotalColumns = (headers) => {
  let total = 0;
  headers.forEach((header) => {
    const nested = header.subheaders || header.headers;
    if (Array.isArray(nested) && nested.length > 0) {
      total += calculateTotalColumns(nested);
    } else {
      total += 1;
    }
  });
  return total;
};

const getMaxDepth = (headers, currentDepth = 0) => {
  let maxDepth = currentDepth;
  headers.forEach((header) => {
    const nested = header.subheaders || header.headers;
    if (Array.isArray(nested) && nested.length > 0) {
      maxDepth = Math.max(maxDepth, getMaxDepth(nested, currentDepth + 1));
    }
  });
  return maxDepth;
};

const getFlattenedRowValues = (rowData, headersDefinition) => {
  let values = [];
  headersDefinition.forEach((header) => {
    const nested = header.subheaders || header.headers;
    if (Array.isArray(nested) && nested.length > 0) {
      values = values.concat(
        getFlattenedRowValues(rowData[header.key] || {}, nested)
      );
    } else if (header.key) {
      values.push({
        key: header.key,
        value: rowData[header.key],
      });
    }
  });
  return values;
};

const formatValueForDisplay = (value) => {
  if (value === null || value === undefined) {
    return '-';
  }
  if (typeof value === 'number' && !Number.isInteger(value)) {
    return parseFloat(value.toFixed(4));
  }
  return value;
};

const getEventBadgeClasses = (eventName) => {
  if (!eventName || eventName === 'inicio_simulacion') {
    return 'bg-light-surface-container text-light-on-surface';
  }
  const lower = String(eventName).toLowerCase();
  if (lower.startsWith('llegada_')) {
    return 'bg-light-primary-tint text-light-on-primary-tint';
  }
  if (lower.startsWith('fin_atencion_')) {
    return 'bg-success-container text-on-success-container';
  }
  if (lower.startsWith('fin_traslado_') || lower.startsWith('fin_interrupcion_')) {
    return 'bg-light-secondary-container text-light-on-secondary-container';
  }
  if (
    lower.startsWith('interrupcion_') ||
    lower.startsWith('abandono_') ||
    lower.startsWith('disconformidad_')
  ) {
    return 'bg-warning-container text-on-warning-container';
  }
  return 'bg-light-surface-container text-light-on-surface';
};

/**
 * Vista de tabla del vector de estado con filtros por servicio,
 * cabeceras multinivel y paginación de filas.
 */
export default function VectorEstadoView({ cabeceras, filas }) {
  const serviceHeaders = useMemo(
    () =>
      cabeceras.filter(
        (header) => header.key && !COLUMNAS_FIJAS.includes(header.key)
      ),
    [cabeceras]
  );

  const [visibleServices, setVisibleServices] = useState({});
  const [mostrarDisconformidad, setMostrarDisconformidad] = useState(false);
  const [paginaActual, setPaginaActual] = useState(0);

  useEffect(() => {
    const inicial = {};
    serviceHeaders.forEach((header) => {
      inicial[header.key] = true;
    });
    setVisibleServices(inicial);
    setPaginaActual(0);
  }, [serviceHeaders]);

  useEffect(() => {
    setPaginaActual(0);
  }, [filas]);

  const allSelected =
    serviceHeaders.length > 0 &&
    serviceHeaders.every((header) => Boolean(visibleServices[header.key]));

  const handleToggleAll = () => {
    const nextValue = !allSelected;
    const nextState = {};
    serviceHeaders.forEach((header) => {
      nextState[header.key] = nextValue;
    });
    setVisibleServices(nextState);
  };

  const handleToggleService = (key) => {
    setVisibleServices((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const filteredCabeceras = useMemo(() => {
    const visibles = cabeceras.filter(
      (header) =>
        COLUMNAS_FIJAS.includes(header.key) || visibleServices[header.key]
    );
    return filtrarCabecerasPorDisconformidad(visibles, mostrarDisconformidad);
  }, [cabeceras, visibleServices, mostrarDisconformidad]);

  const headerRows = useMemo(() => {
    const maxDepth = getMaxDepth(filteredCabeceras);
    const rows = Array.from({ length: maxDepth + 1 }, () => []);

    const process = (headers, level = 0, parentIsService = false) => {
      headers.forEach((header) => {
        const nested = header.subheaders || header.headers;
        const hasNested = Array.isArray(nested) && nested.length > 0;
        const isServiceGroup =
          level === 0 && !COLUMNAS_FIJAS.includes(header.key);

        if (hasNested) {
          rows[level].push({
            ...header,
            colspan: calculateTotalColumns([header]),
            rowspan: 1,
            level,
            isServiceGroup,
            parentIsService,
          });
          process(nested, level + 1, isServiceGroup);
        } else {
          rows[level].push({
            ...header,
            colspan: 1,
            rowspan: maxDepth - level + 1,
            level,
            isServiceGroup: false,
            parentIsService,
          });
        }
      });
    };

    process(filteredCabeceras);
    return rows;
  }, [filteredCabeceras]);

  const totalPaginas = Math.max(1, Math.ceil(filas.length / FILAS_POR_PAGINA));
  const inicio = paginaActual * FILAS_POR_PAGINA;
  const fin = Math.min(inicio + FILAS_POR_PAGINA, filas.length);
  const filasVisibles = filas.slice(inicio, fin);

  return (
    <main className='flex-1 w-full max-w-[1360px] mx-auto px-page-margin py-gutter-xl flex flex-col gap-gutter-xl'>
      {/* Filtro de servicios */}
      <section
        aria-labelledby='filter-services-title'
        className='group bg-light-surface-container-lowest border-[1.5px] border-light-outline-variant hover:border-light-primary transition-colors duration-state-change rounded p-gutter-xl shadow-[0_2px_6px_rgba(0,67,82,0.05),inset_0_1px_0_rgba(255,255,255,0.9)] flex flex-col gap-gutter-lg'
      >
        <header className='flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md border-b border-light-surface-container-high pb-gutter-md'>
          <div className='flex items-center gap-gutter-md'>
            <div className='w-8 h-8 rounded bg-light-primary-tint text-light-on-primary-tint group-hover:bg-light-primary group-hover:text-light-on-primary transition-colors duration-state-change flex items-center justify-center shrink-0'>
              <span
                className='material-symbols-outlined text-[18px]'
                aria-hidden='true'
              >
                filter_alt
              </span>
            </div>
          <div className='flex items-center justify-between flex-1 gap-gutter-md flex-wrap'>
            <div>
              <h2
                id='filter-services-title'
                className='font-title text-title-md text-light-on-surface'
              >
                Seleccionar servicios y columnas a mostrar
              </h2>
              <p className='font-body text-body-sm text-light-on-surface-variant'>
                Filtra servicios, servidores polivalentes y columnas opcionales en
                la tabla del vector de estados.
              </p>
            </div>
            <label className='inline-flex items-center gap-2 cursor-pointer font-label text-label-md text-light-on-surface shrink-0'>
              <input
                type='checkbox'
                checked={mostrarDisconformidad}
                onChange={(e) => setMostrarDisconformidad(e.target.checked)}
                className='rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary'
              />
              <span>Columna clientes_disconformes</span>
            </label>
          </div>
          </div>
        </header>

        <div
          className='flex flex-wrap items-center gap-gutter-sm'
          role='group'
          aria-label='Filtros de servicios'
        >
          <button
            type='button'
            aria-pressed={allSelected}
            onClick={handleToggleAll}
            className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded border shadow-sm transition-colors duration-state-change ${
              allSelected
                ? 'bg-light-primary text-light-on-primary border-light-primary'
                : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:border-light-primary'
            }`}
          >
            <span
              className='material-symbols-outlined text-[16px]'
              aria-hidden='true'
            >
              done_all
            </span>
            <span className='font-label text-label-md'>Seleccionar Todos</span>
          </button>

          {serviceHeaders.map((header) => {
            const activo = Boolean(visibleServices[header.key]);
            const esPol = Boolean(header.esGrupoPolivalente);
            const titulo = header.title || header.name || header.key;
            return (
              <button
                key={header.key}
                type='button'
                aria-pressed={activo}
                onClick={() => handleToggleService(header.key)}
                className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded border transition-all duration-state-change ${
                  esPol
                    ? 'bg-light-secondary-container text-light-on-secondary-container border-light-secondary/30 hover:border-light-secondary'
                    : 'bg-light-primary-tint text-light-on-primary-tint border-light-primary/30 hover:border-light-primary'
                } ${activo ? '' : 'opacity-50'}`}
              >
                <span
                  className='material-symbols-outlined text-[16px]'
                  aria-hidden='true'
                >
                  {activo ? 'check' : 'add'}
                </span>
                <span className='font-label text-label-md'>{titulo}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Tabla de traza de eventos */}
      <section
        aria-labelledby='vector-table-title'
        className='bg-light-surface-container-lowest border-[1.5px] border-light-outline-variant rounded shadow-[0_2px_8px_rgba(0,67,82,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] flex flex-col overflow-hidden'
      >
        <header className='px-gutter-xl py-gutter-lg border-b border-light-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md bg-light-surface-container-low/60'>
          <h2
            id='vector-table-title'
            className='font-headline text-headline-md text-light-on-surface'
          >
            Traza de eventos de simulación
          </h2>

          <div className='flex flex-wrap items-center gap-gutter-md'>
            <div className='flex items-center gap-gutter-xs'>
              <span
                className='w-2 h-2 rounded-full bg-light-primary'
                aria-hidden='true'
              />
              <span className='font-body text-body-sm text-light-on-surface-variant'>
                Llegada de cliente
              </span>
            </div>
            <div className='flex items-center gap-gutter-xs'>
              <span
                className='w-2 h-2 rounded-full bg-success'
                aria-hidden='true'
              />
              <span className='font-body text-body-sm text-light-on-surface-variant'>
                Fin de atención
              </span>
            </div>
            <div className='flex items-center gap-gutter-xs'>
              <span
                className='w-2 h-2 rounded-full bg-warning'
                aria-hidden='true'
              />
              <span className='font-body text-body-sm text-light-on-surface-variant'>
                Ausencia de servidor
              </span>
            </div>
            <div className='flex items-center gap-gutter-xs'>
              <span
                className='w-2 h-2 rounded-full bg-light-secondary'
                aria-hidden='true'
              />
              <span className='font-body text-body-sm text-light-on-surface-variant'>
                Regreso de servidor
              </span>
            </div>
          </div>
        </header>

        <div className='w-full overflow-x-auto max-h-[68vh]'>
          <table className='w-full border-collapse text-left'>
            <thead className='sticky top-0 z-10 bg-light-surface-container-lowest'>
              {headerRows.map((row, rowIndex) => {
                const isBottomTier = rowIndex === headerRows.length - 1;
                return (
                  <tr
                    key={rowIndex}
                    className={
                      isBottomTier
                        ? 'bg-light-surface-container'
                        : 'bg-light-surface-container-low'
                    }
                  >
                    {row.map((header, colIndex) => {
                      const tituloHeader =
                        header.title || header.name || header.key;

                      return (
                        <th
                          key={`${rowIndex}-${colIndex}-${header.key || tituloHeader}`}
                          colSpan={header.colspan}
                          rowSpan={header.rowspan}
                          scope={header.colspan > 1 ? 'colgroup' : 'col'}
                          style={{
                            boxShadow:
                              'inset -1px 0 0 rgba(0, 0, 0, 0.15), inset 0 -1px 0 rgba(0, 0, 0, 0.15)',
                          }}
                          className={`px-gutter-md text-center py-gutter-sm whitespace-nowrap align-middle ${
                            header.isServiceGroup
                              ? 'font-headline text-label-lg text-light-primary text-center bg-light-primary-tint'
                              : rowIndex === 0 &&
                                  COLUMNAS_FIJAS.includes(header.key)
                                ? `font-label text-label-md text-light-on-surface ${
                                    header.key === 'evento'
                                      ? 'text-left px-gutter-lg'
                                      : 'text-center'
                                  }`
                                : header.colspan > 1
                                  ? 'font-label text-label-md text-light-on-surface text-center'
                                  : 'font-label text-label-sm text-light-on-surface-variant text-center'
                          }`}
                        >
                          {tituloHeader}
                        </th>
                      );
                    })}
                  </tr>
                );
              })}
            </thead>

            <tbody className='divide-y divide-light-outline-variant/60'>
              {filasVisibles.map((fila, idx) => {
                const valores = getFlattenedRowValues(fila, filteredCabeceras);
                const zebra =
                  idx % 2 === 1 ? 'bg-light-surface-container-low/50' : '';

                return (
                  <tr
                    key={`${fila.simulacion}-${idx}`}
                    className={`${zebra} hover:bg-light-primary-tint/25 transition-colors duration-state-change`}
                  >
                    {valores.map((cell, colIndex) => {
                      const formatted = formatValueForDisplay(cell.value);
                      const isEmpty = formatted === '-';

                      if (colIndex === 0 && cell.key === 'simulacion') {
                        return (
                          <td
                            key={colIndex}
                            className='px-gutter-md py-gutter-sm border-r border-light-outline-variant/60 font-mono text-mono-sm tabular-nums text-center text-light-on-surface-variant'
                          >
                            {formatted}
                          </td>
                        );
                      }

                      if (colIndex === 1 && cell.key === 'evento') {
                        return (
                          <td
                            key={colIndex}
                            className='px-gutter-lg py-gutter-sm border-r border-light-outline-variant/60 whitespace-nowrap text-left'
                          >
                            <span
                              className={`inline-flex items-center px-gutter-sm py-0.5 rounded-sm font-mono text-mono-sm ${getEventBadgeClasses(
                                formatted,
                              )}`}
                            >
                              {formatted}
                            </span>
                          </td>
                        );
                      }

                      return (
                        <td
                          key={colIndex}
                          className={`px-gutter-md py-gutter-sm border-r border-light-outline-variant/40 font-mono text-mono-sm tabular-nums text-center ${
                            isEmpty
                              ? 'text-light-on-surface-variant'
                              : 'text-light-on-surface'
                          }`}
                        >
                          {formatted}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <footer className='px-gutter-xl py-gutter-md border-t border-light-outline-variant bg-light-surface-container-low/60 flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm'>
          <span className='font-body text-body-sm text-light-on-surface-variant'>
            {filas.length > 0
              ? `Mostrando filas ${inicio + 1} a ${fin} de ${filas.length} seleccionadas (desplaza horizontalmente para ver los demás servicios).`
              : 'No hay filas para mostrar.'}
          </span>

          <div className='flex items-center gap-gutter-sm'>
            <button
              type='button'
              disabled={paginaActual === 0}
              onClick={() => setPaginaActual((p) => Math.max(0, p - 1))}
              className='inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest text-light-primary border-[1.5px] border-light-outline-variant hover:border-light-primary hover:bg-light-primary-tint transition-colors duration-state-change disabled:opacity-50 disabled:cursor-not-allowed'
            >
              <span
                className='material-symbols-outlined text-[16px]'
                aria-hidden='true'
              >
                chevron_left
              </span>
              <span className='font-label text-label-md'>Anterior</span>
            </button>

            <span className='font-mono text-mono-sm tabular-nums text-light-on-surface-variant px-gutter-xs'>
              {paginaActual + 1} / {totalPaginas}
            </span>

            <button
              type='button'
              disabled={paginaActual >= totalPaginas - 1}
              onClick={() =>
                setPaginaActual((p) => Math.min(totalPaginas - 1, p + 1))
              }
              className='inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest text-light-primary border-[1.5px] border-light-outline-variant hover:border-light-primary hover:bg-light-primary-tint transition-colors duration-state-change disabled:opacity-50 disabled:cursor-not-allowed'
            >
              <span className='font-label text-label-md'>Siguiente</span>
              <span
                className='material-symbols-outlined text-[16px]'
                aria-hidden='true'
              >
                chevron_right
              </span>
            </button>
          </div>
        </footer>
      </section>
    </main>
  );
}
