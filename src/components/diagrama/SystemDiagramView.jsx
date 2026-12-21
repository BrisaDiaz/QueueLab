import { useEffect, useMemo, useRef, useState } from 'react';
import mermaid from 'mermaid';
import {
  calcularTasaEquivalente,
  formatearResumenDistribucion,
  obtenerSufijoTasa,
  obtenerSufijoTiempo,
} from '../../utils/distributions';
import { formatearDecimal } from '../../utils/serviceUiConfig';

const safeId = (raw) => `n_${String(raw || '').replace(/[^a-zA-Z0-9_]/g, '_')}`;
const escapeLabel = (text) =>
  String(text || '').replace(/"/g, "'").replace(/[<>&]/g, '');

const generarDiagramaMermaid = ({
  simulacion,
  servicios = [],
  servidoresPolivalentes = [],
  interrupcionesGlobales = [],
}) => {
  if (servicios.length === 0) return '';

  const unidad = simulacion?.unidad_tiempo || 'horas';
  const sufT = obtenerSufijoTiempo(unidad);
  const sufR = obtenerSufijoTasa(unidad);
  const lines = ['flowchart LR'];

  lines.push(
    '  classDef arrivalNode fill:#DCEFF2,stroke:#004352,stroke-width:1.5px,color:#002028;'
  );
  lines.push(
    '  classDef serviceNode fill:#FFFFFF,stroke:#004352,stroke-width:1.5px,color:#131C1E;'
  );
  lines.push(
    '  classDef noArrivalNode fill:#F4F7F8,stroke:#526165,stroke-dasharray:4 2,stroke-width:1.5px,color:#131C1E;'
  );
  lines.push(
    '  classDef polNode fill:#EEF2FA,stroke:#36588A,stroke-width:1.5px,color:#16243B;'
  );
  lines.push(
    '  classDef exitNode fill:#E6F4EA,stroke:#1B6E3D,stroke-width:1.5px,color:#0B381E;'
  );

  const serviciosConLlegada = servicios.filter(
    (s) => s.llegadas?.distribucion !== 'ninguna'
  );
  if (serviciosConLlegada.length > 0) {
    const capTxt = simulacion?.capacidad_global_sistema?.habilitada
      ? `<br/>Cap. máx: ${simulacion.capacidad_global_sistema.capacidad}`
      : '';
    lines.push(`  EXT(["Llegadas al sistema${capTxt}"]):::arrivalNode`);
  }

  let haySalidas = false;
  servicios.forEach((srv) => {
    const nId = safeId(srv.id);
    const sinLleg = srv.llegadas?.distribucion === 'ninguna';
    const cantSrv =
      srv.servidores?.modo === 'heterogeneo'
        ? (srv.servidores.heterogeneos || []).length
        : srv.servidores?.cantidad || 1;
    const modoTxt =
      srv.servidores?.modo === 'heterogeneo' ? 'heterog.' : 'homog.';
    const preempTxt = srv.prioridad_preemptiva ? ' · Preempt.' : '';
    const intTxt =
      srv.interrupciones?.length > 0
        ? `<br/>⚡ ${srv.interrupciones.length} interrup.`
        : '';

    const label = `${escapeLabel(srv.nombre)}<br/>Colas: ${srv.colas.length}${preempTxt} · Srv: ${cantSrv} ${modoTxt}${intTxt}`;
    lines.push(
      `  ${nId}["${label}"]:::${sinLleg ? 'noArrivalNode' : 'serviceNode'}`
    );

    if (!sinLleg) {
      const tasa = calcularTasaEquivalente(srv.llegadas);
      lines.push(
        `  EXT -->|"~${formatearDecimal(tasa, 1)} ${sufR}"| ${nId}`
      );
    }

    const sumaDeriv = (srv.servicios_subsiguientes || []).reduce(
      (acc, d) => acc + (Number(d.probabilidad) || 0),
      0
    );
    (srv.servicios_subsiguientes || []).forEach((der) => {
      if (!der.servicio_destino_id) return;
      const destId = safeId(der.servicio_destino_id);
      lines.push(`  ${nId} -->|"${der.probabilidad}%"| ${destId}`);
    });

    if (sumaDeriv < 99.95) {
      haySalidas = true;
      const pctSal = Math.max(0, Math.round((100 - sumaDeriv) * 100) / 100);
      lines.push(`  ${nId} -->|"${pctSal}% sale"| SAL`);
    }
  });

  if (haySalidas) {
    lines.push('  SAL(["Salida del sistema"]):::exitNode');
  }

  (servidoresPolivalentes || [])
    .filter((p) => p.activo !== false)
    .forEach((pol) => {
      const pId = safeId(`pol_${pol.id}`);
      const trTxt = pol.tiempo_traslado_habilitado
        ? `<br/>Traslado: ${escapeLabel(
            formatearResumenDistribucion(pol.distribucion_traslado, sufT)
          )}`
        : '';
      lines.push(
        `  ${pId}{{"Polivalente: ${escapeLabel(pol.nombre)}${trTxt}"}}:::polNode`
      );
      (pol.asignaciones || []).forEach((asig) => {
        if (!asig.servicio_id) return;
        lines.push(
          `  ${pId} -. "Prioridad ${asig.prioridad}" .-> ${safeId(
            asig.servicio_id
          )}`
        );
      });
    });

  if (interrupcionesGlobales.length > 0) {
    lines.push(
      `  INTG[/"⚡ ${interrupcionesGlobales.length} Interrupción(es) Global(es)"/]:::noArrivalNode`
    );
  }

  return lines.join('\n');
};

/**
 * Vista interactiva del diagrama de flujo del sistema generado dinámicamente
 * en formato Mermaid a partir de la configuración actual.
 */
export default function SystemDiagramView({ configState }) {
  const {
    simulacion,
    servicios,
    servidoresPolivalentes,
    interrupcionesGlobales,
  } = configState;

  const [zoom, setZoom] = useState(1);
  const [mostrarCodigo, setMostrarCodigo] = useState(false);
  const [svgHtml, setSvgHtml] = useState('');
  const [errorRender, setErrorRender] = useState(null);
  const renderCounterRef = useRef(0);

  const dsl = useMemo(
    () =>
      generarDiagramaMermaid({
        simulacion,
        servicios,
        servidoresPolivalentes,
        interrupcionesGlobales,
      }),
    [simulacion, servicios, servidoresPolivalentes, interrupcionesGlobales]
  );

  useEffect(() => {
    if (!dsl) {
      setSvgHtml('');
      return;
    }

    let cancelado = false;
    mermaid.initialize({
      startOnLoad: false,
      theme: 'base',
      securityLevel: 'loose',
      themeVariables: {
        primaryColor: '#E3EFF2',
        primaryBorderColor: '#004352',
        lineColor: '#4A5559',
        fontFamily: 'Inter, system-ui, sans-serif',
        fontSize: '13px',
      },
      flowchart: {
        htmlLabels: true,
        curve: 'basis',
      },
    });

    renderCounterRef.current += 1;
    const renderId = `queuelab_mermaid_${renderCounterRef.current}`;

    mermaid
      .render(renderId, dsl)
      .then(({ svg }) => {
        if (!cancelado) {
          setSvgHtml(svg);
          setErrorRender(null);
        }
      })
      .catch((err) => {
        if (!cancelado) {
          setErrorRender(err?.message || 'Error al renderizar el diagrama');
        }
      });

    return () => {
      cancelado = true;
    };
  }, [dsl]);

  return (
    <main className='flex-1 w-full max-w-[1360px] mx-auto px-page-margin py-gutter-xl flex flex-col gap-gutter-lg'>
      <header className='flex flex-wrap items-center justify-between gap-gutter-md'>
        <div>
          <h1 className='font-headline text-headline-sm text-light-on-surface'>
            Diagrama del Sistema
          </h1>
          <p className='font-body text-body-md text-light-on-surface-variant'>
            Topología en vivo de llegadas, servicios, polivalentes y
            derivaciones
          </p>
        </div>

        <div className='flex flex-wrap items-center gap-gutter-sm'>
          <div className='inline-flex items-center rounded border border-light-outline-variant bg-light-surface-container-lowest p-0.5'>
            <button
              type='button'
              onClick={() => setZoom((z) => Math.max(0.4, z - 0.15))}
              aria-label='Alejar diagrama'
              className='px-2 py-1 text-light-on-surface-variant hover:text-light-primary'
            >
              <span className='material-symbols-outlined text-[18px]'>
                zoom_out
              </span>
            </button>
            <button
              type='button'
              onClick={() => setZoom(1)}
              className='px-2 py-1 font-mono text-mono-sm text-light-on-surface'
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type='button'
              onClick={() => setZoom((z) => Math.min(2.2, z + 0.15))}
              aria-label='Acercar diagrama'
              className='px-2 py-1 text-light-on-surface-variant hover:text-light-primary'
            >
              <span className='material-symbols-outlined text-[18px]'>
                zoom_in
              </span>
            </button>
          </div>

          <button
            type='button'
            onClick={() => setMostrarCodigo((v) => !v)}
            className='inline-flex items-center gap-1.5 px-gutter-md py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:border-light-primary font-label text-label-md'
          >
            <span className='material-symbols-outlined text-[18px]'>code</span>
            <span>{mostrarCodigo ? 'Ocultar Mermaid' : 'Ver código Mermaid'}</span>
          </button>
        </div>
      </header>

      {servicios.length === 0 ? (
        <div className='rounded border-[1.5px] border-dashed border-light-outline-variant bg-light-surface-container-lowest p-gutter-2xl text-center'>
          <p className='font-body text-body-md text-light-on-surface-variant'>
            Agrega al menos un servicio o carga los servicios de demo para
            visualizar el grafo del sistema.
          </p>
        </div>
      ) : (
        <section className='bg-light-surface-container-lowest border-[1.5px] border-light-outline-variant rounded shadow-[0_2px_6px_rgba(0,67,82,0.05)] overflow-hidden'>
          {errorRender ? (
            <div className='p-gutter-xl text-light-error font-body text-body-md'>
              {errorRender}
            </div>
          ) : (
            <div className='w-full overflow-auto min-h-[380px] max-h-[680px] p-gutter-xl bg-light-surface-container-low/40'>
              <div
                style={{
                  transform: `scale(${zoom})`,
                  transformOrigin: 'top left',
                }}
                className='transition-transform duration-150 inline-block min-w-full'
                dangerouslySetInnerHTML={{ __html: svgHtml }}
              />
            </div>
          )}

          {mostrarCodigo && (
            <pre className='border-t border-light-outline-variant bg-light-surface-container-high/60 p-gutter-lg font-mono text-mono-sm text-light-on-surface overflow-x-auto'>
              {dsl}
            </pre>
          )}
        </section>
      )}
    </main>
  );
}
