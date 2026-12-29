import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import mermaid from 'mermaid';
import {
  LABELS_DISTRIBUCION,
  formatearResumenDistribucion,
  obtenerSufijoTiempo,
} from '../../utils/distributions';
import { obtenerServidoresDelServicio } from '../../utils/simulationConfigSchema';

const ZOOM_MIN = 0.5;
const ZOOM_MAX = 3;
const ZOOM_STEP = 0.25;

const LEYENDA_COMPONENTES = [
  {
    label: 'Fuente de llegada',
    shapeStyle: {
      borderRadius: '999px',
      background: '#E4F3EB',
      border: '1.5px solid #157A52',
    },
  },
  {
    label: 'Cola de espera',
    shapeStyle: {
      borderRadius: '2px',
      background: '#EEF4F4',
      border: '1.5px solid #6F8388',
    },
  },
  {
    label: 'Servidor homogéneo',
    shapeStyle: {
      borderRadius: '999px',
      background: '#0B3D4A',
    },
  },
  {
    label: 'Servidor heterogéneo',
    shapeStyle: {
      borderRadius: '999px',
      background: '#14505F',
    },
  },
  {
    label: 'Servidor polivalente',
    shapeStyle: {
      borderRadius: '999px',
      background: '#FBEDE7',
      border: '1.5px dashed #B0492B',
    },
  },
  {
    label: 'Servidor interrumpido',
    shapeStyle: {
      borderRadius: '999px',
      background: '#FBE9E7',
      border: '1.5px solid #B3261E',
    },
  },
  {
    label: 'Interrupción global',
    shapeStyle: {
      borderRadius: '3px',
      background: '#FDEED8',
      border: '1.5px solid #A35F00',
    },
  },
  {
    label: 'Salida completada',
    shapeStyle: {
      borderRadius: '999px',
      background: '#E8F1F3',
      border: '1.5px solid #0B3D4A',
    },
  },
  {
    label: 'Salida no atendida',
    shapeStyle: {
      borderRadius: '999px',
      background: '#FDE8C9',
      border: '1.5px dashed #A35F00',
    },
  },
];

const escMmd = (str) =>
  String(str || '')
    .replace(/"/g, "'")
    .replace(/\r?\n/g, ' ')
    .replace(/[<>]/g, '');

const construirDiagramaYDetalles = ({
  simulacion,
  servicios = [],
  servidoresPolivalentes = [],
  interrupcionesGlobales = [],
}) => {
  const unidad = simulacion?.unidad_tiempo || 'horas';
  const sufT = obtenerSufijoTiempo(unidad);

  const lines = [
    'flowchart LR',
    '    classDef arrival fill:#E4F3EB,stroke:#157A52,stroke-width:1.5px,color:#0A3A26,font-weight:600',
    '    classDef systemBox fill:#FBFDFD,stroke:#0B3D4A,stroke-width:2px,color:#131E20',
    '    classDef serviceBox fill:#FFFFFF,stroke:#0B3D4A,stroke-width:1.75px,color:#131E20',
    '    classDef queueNode fill:#EEF4F4,stroke:#6F8388,stroke-width:1.25px,color:#131E20',
    '    classDef serverHom fill:#0B3D4A,stroke:#082C36,stroke-width:1.25px,color:#FFFFFF',
    '    classDef serverHet fill:#14505F,stroke:#0C3B47,stroke-width:1.25px,color:#FFFFFF',
    '    classDef serverPoly fill:#FBEDE7,stroke:#B0492B,stroke-width:1.5px,stroke-dasharray: 4 3,color:#5C1F0C',
    '    classDef serverInt fill:#FBE9E7,stroke:#B3261E,stroke-width:1.75px,color:#7A120B',
    '    classDef exitOk fill:#E8F1F3,stroke:#0B3D4A,stroke-width:1.5px,color:#0B3D4A,font-weight:600',
    '    classDef exitDrop fill:#FDEED8,stroke:#A35F00,stroke-width:1.25px,stroke-dasharray: 4 3,color:#4A2B00',
    '    classDef globalAlert fill:#FDEED8,stroke:#A35F00,stroke-width:1.5px,color:#4A2B00,font-weight:600',
    '',
  ];

  const details = {};
  const serviceSubgraphIds = [];
  const serviceQueueIdsMap = new Map();
  const serviceQueueObjMap = new Map();
  const activeServices = (servicios || []).filter(Boolean);

  if (activeServices.length === 0) {
    lines.push('    EMPTY(["Sin servicios configurados"]):::queueNode');
    details.EMPTY = {
      title: 'Sin servicios',
      rows: [['', 'Agrega un servicio en la pestaña Configuración']],
    };
    return { dsl: lines.join('\n'), details };
  }

  // Fuentes de llegada externas (solo servicios con llegadas directas)
  activeServices.forEach((srv, si) => {
    if (srv.llegadas?.distribucion === 'ninguna') return;
    const arrId = `IN_${si}`;
    const srvLabel = escMmd(srv.nombre || `Servicio ${si + 1}`);
    lines.push(`    ${arrId}(["${srvLabel}"]):::arrival`);

    const reqSummary =
      srv.tipos_solicitud_habilitado && srv.tipos_solicitud?.length > 0
        ? srv.tipos_solicitud
            .map((r) => `${r.porcentaje}% ${escMmd(r.nombre)}`)
            .join(', ')
        : '100% General';
    details[arrId] = {
      title: `Llegadas · ${srv.nombre}`,
      rows: [
        ['Distribución', formatearResumenDistribucion(srv.llegadas, sufT)],
        ['Tipos', reqSummary],
      ],
    };
  });

  const hasAnyDrop =
    Boolean(simulacion?.capacidad_global_sistema?.habilitada) ||
    activeServices.some((srv) =>
      (srv.colas || []).some(
        (q) => q.abandono_habilitado || q.capacidad_habilitada,
      ),
    );

  const hasAnyExitOk = activeServices.some((srv) => {
    const subs = (srv.servicios_subsiguientes || []).filter(
      (d) => d.servicio_destino_id && Number(d.probabilidad) > 0,
    );
    const totalSubPct = subs.reduce(
      (acc, d) => acc + (Number(d.probabilidad) || 0),
      0,
    );
    const exitPct = Math.max(0, Math.round((100 - totalSubPct) * 100) / 100);
    return exitPct > 0 || subs.length === 0;
  });

  lines.push('');
  if (hasAnyExitOk) {
    lines.push('    OUT_OK(["Completada"]):::exitOk');
    details.OUT_OK = {
      title: 'Salida Completada',
      rows: [['', 'Entidades que finalizaron todos los servicios requeridos']],
    };
  }
  if (hasAnyDrop) {
    lines.push('    OUT_DROP(["No atendida"]):::exitDrop');
    details.OUT_DROP = {
      title: 'Salida No Atendida',
      rows: [
        [
          '',
          'Entidades rechazadas por capacidad máxima o retiradas por abandono',
        ],
      ],
    };
  }

  lines.push('');
  lines.push('    subgraph SYS ["<b>Sistema</b>"]');
  lines.push('        direction LR');

  // Interrupciones globales dentro del Sistema
  (interrupcionesGlobales || []).forEach((gInt, gi) => {
    const gId = `G_INT_${gi}`;
    const gName = escMmd(gInt.nombre || `Interrupción ${gi + 1}`);
    const gBeh =
      gInt.prioridad_interrupcion === 'no_preemptiva'
        ? 'No preemptiva'
        : 'Preemptiva';
    const gFreq =
      gInt.modo_programacion === 'unica'
        ? `Única - ${formatearResumenDistribucion(gInt.primera_ocurrencia_dist, sufT)}`
        : `Periódica - ${formatearResumenDistribucion(gInt.intervalo_dist, sufT)}`;
    const gDur =
      gInt.duracion_tipo === 'permanente'
        ? 'Permanente'
        : gInt.duracion_tipo === 'probabilistica'
          ? 'Probabilística'
          : formatearResumenDistribucion(gInt.duracion_dist, sufT);
    const afectaTxt =
      gInt.alcance === 'seleccion'
        ? (gInt.servicios_ids || [])
            .map((id) => activeServices.find((s) => s.id === id)?.nombre)
            .filter(Boolean)
            .join(', ') || 'Selección vacía'
        : 'Todos los servicios';

    lines.push(`        ${gId}["${gName}"]:::globalAlert`);
    details[gId] = {
      title: `Interrupción Global: ${gInt.nombre || `Interrupción ${gi + 1}`}`,
      rows: [
        ['Tipo', gBeh],
        ['Frecuencia', gFreq],
        ['Duración', gDur],
        ['Afecta', afectaTxt],
      ],
    };
  });

  // Servidores polivalentes activos dentro del Sistema
  const mtEntries = [];
  (servidoresPolivalentes || [])
    .filter((p) => p.activo !== false)
    .forEach((pol, mi) => {
      const pId = `P_${mi}`;
      const pName = escMmd(pol.nombre || `Polivalente ${mi + 1}`);
      const asigs = [...(pol.asignaciones || [])].sort(
        (a, b) => (a.prioridad || 1) - (b.prioridad || 1),
      );
      const assignedNames = asigs
        .map((a) => activeServices.find((s) => s.id === a.servicio_id)?.nombre)
        .filter(Boolean);
      const tieneIntPol = (pol.interrupciones || []).length > 0;

      lines.push(`        ${pId}(("${pName}")):::serverPoly`);
      details[pId] = {
        title: pol.nombre || `Polivalente ${mi + 1}`,
        rows: [
          [
            'Servicios',
            assignedNames.length > 0 ? assignedNames.join(', ') : 'Sin asignar',
          ],
          [
            'Traslado',
            pol.tiempo_traslado_habilitado
              ? formatearResumenDistribucion(pol.distribucion_traslado, sufT)
              : 'Sin traslado',
          ],
          ...(tieneIntPol
            ? [
                [
                  'Interrupciones',
                  pol.interrupciones.map((i) => i.nombre).join(', '),
                ],
              ]
            : []),
        ],
      };
      mtEntries.push({ pId, asigs });
    });

  // Subgrafos por servicio
  activeServices.forEach((srv, si) => {
    const subId = `SRV_${si}`;
    serviceSubgraphIds.push(subId);
    const srvLabel = escMmd(srv.nombre || `Servicio ${si + 1}`);
    const colasOrdenadas = [...(srv.colas || [])].sort(
      (a, b) => (a.prioridad || 1) - (b.prioridad || 1),
    );
    const sinLlegadas = srv.llegadas?.distribucion === 'ninguna';

    lines.push('');
    lines.push(`        subgraph ${subId} ["<b>${srvLabel}</b>"]`);
    lines.push('            direction LR');

    const qIds = [];
    const qMapForSrv = new Map();
    colasOrdenadas.forEach((q, qi) => {
      const qId = `Q_${si}_${qi}`;
      qIds.push(qId);
      qMapForSrv.set(q.id, qId);
      const qName = escMmd(q.nombre || `Cola ${qi + 1}`);
      lines.push(
        `            ${qId}[["${qName} · P${q.prioridad} · ${escMmd(q.disciplina || 'FIFO')}"]]:::queueNode`,
      );

      const rows = [
        ['Prioridad', `P${q.prioridad}`],
        ...(colasOrdenadas.length > 1
          ? [
              [
                'Modo prioridad',
                srv.prioridad_preemptiva
                  ? 'Preemptiva (interrumpe)'
                  : 'No preemptiva (al quedar libre)',
              ],
            ]
          : []),
        ['Disciplina', q.disciplina || 'FIFO'],
        [
          'Capacidad',
          q.capacidad_habilitada ? `Máx ${q.capacidad_maxima}` : 'Sin límite',
        ],
        [
          'Abandono',
          q.abandono_habilitado
            ? formatearResumenDistribucion(q.abandono_dist, sufT)
            : 'Sin límite',
        ],
        [
          'Disconformidad',
          q.tiempo_disconformidad_habilitado
            ? `${formatearResumenDistribucion(q.disconformidad_dist, sufT)} (permanece en cola)`
            : 'Sin límite',
        ],
        [
          sinLlegadas ? 'Origen' : 'Proporción',
          sinLlegadas ? 'Solo derivados' : `${q.porcentaje_clientes ?? 0}%`,
        ],
      ];
      details[qId] = { title: q.nombre || `Cola ${qi + 1}`, rows };
    });

    serviceQueueIdsMap.set(srv.id, qIds);
    serviceQueueObjMap.set(srv.id, qMapForSrv);

    // Servidores del servicio
    const esHet = srv.servidores?.modo === 'heterogeneo';
    const srvList = obtenerServidoresDelServicio(srv);
    const localInts = srv.interrupciones || [];
    const globalAffectsSrv = (interrupcionesGlobales || []).filter(
      (g) => g.alcance === 'todos' || (g.servicios_ids || []).includes(srv.id),
    );

    const sIds = [];
    srvList.forEach((sv, sj) => {
      const sId = `S_${si}_${sj}`;
      sIds.push(sId);
      const sName = escMmd(sv.nombre || `Servidor ${sj + 1}`);

      const intsAfectando = localInts.filter((it) =>
        (it.servidores_afectados_ids || []).includes(sv.id),
      );
      const intsContingencia = localInts.filter((it) =>
        (it.servidores_contingencia_ids || []).includes(sv.id),
      );
      const intsSuplencia = localInts.filter((it) =>
        (it.servidores_suplencia_ids || []).includes(sv.id),
      );
      const tieneInt = intsAfectando.length > 0 || globalAffectsSrv.length > 0;
      const cls = tieneInt ? 'serverInt' : esHet ? 'serverHet' : 'serverHom';

      lines.push(`            ${sId}(("${sName}")):::${cls}`);

      const attnRows = [];
      if (
        esHet &&
        sv.servidor?.usar_tiempo_por_solicitud &&
        srv.tipos_solicitud_habilitado
      ) {
        (sv.servidor.tipos_solicitud_habilitados_ids || []).forEach((solId) => {
          const sol = srv.tipos_solicitud.find((x) => x.id === solId);
          const dist =
            sv.servidor.tiempos_por_solicitud?.[solId] ||
            sv.servidor.distribucion_atencion;
          attnRows.push([
            sol?.nombre || 'Solicitud',
            formatearResumenDistribucion(dist, sufT),
          ]);
        });
      } else {
        const distAt = esHet
          ? sv.servidor?.distribucion_atencion
          : srv.servidores?.distribucion_atencion;
        attnRows.push(['Atención', formatearResumenDistribucion(distAt, sufT)]);
      }

      const roles = [];
      if (intsAfectando.length > 0) {
        roles.push(
          `Afectado: ${intsAfectando.map((i) => i.nombre).join(', ')}`,
        );
      }
      if (intsContingencia.length > 0) {
        roles.push(
          `Contingencia: ${intsContingencia.map((i) => i.nombre).join(', ')}`,
        );
      }
      if (intsSuplencia.length > 0) {
        roles.push(
          `Suplencia: ${intsSuplencia.map((i) => i.nombre).join(', ')}`,
        );
      }
      if (globalAffectsSrv.length > 0) {
        roles.push(
          `Global: ${globalAffectsSrv.map((g) => g.nombre).join(', ')}`,
        );
      }

      details[sId] = {
        title: `${sv.nombre}`,
        rows: [
          ...attnRows,
          ['Estado', roles.length > 0 ? roles.join(' · ') : 'Activo'],
        ],
      };

      // Conexiones Cola -> Servidor (respetando restricción de colas en heterogéneos)
      colasOrdenadas.forEach((q, qi) => {
        const qId = `Q_${si}_${qi}`;
        const asignadoACola =
          !esHet ||
          !sv.servidor?.capacidad_colas_habilitada ||
          (sv.servidor.colas_asignadas_ids || []).includes(q.id);
        if (asignadoACola) {
          lines.push(`            ${qId} --> ${sId}`);
        }
      });
    });

    lines.push('        end');
  });

  lines.push('    end');
  lines.push('');

  // Conexiones externas (Llegadas -> Colas, Colas -> Salida no atendida, Servidores -> Derivaciones / Salida OK)
  activeServices.forEach((srv, si) => {
    const sinLlegadas = srv.llegadas?.distribucion === 'ninguna';
    const arrId = `IN_${si}`;
    const colasOrdenadas = [...(srv.colas || [])].sort(
      (a, b) => (a.prioridad || 1) - (b.prioridad || 1),
    );

    colasOrdenadas.forEach((q, qi) => {
      const qId = `Q_${si}_${qi}`;
      if (!sinLlegadas) {
        lines.push(`    ${arrId} -->|"${q.porcentaje_clientes ?? 0}%"| ${qId}`);
      }
      if (q.abandono_habilitado || q.capacidad_habilitada) {
        const dropLabel =
          q.abandono_habilitado && q.capacidad_habilitada
            ? 'Abandono / Cap. máx.'
            : q.abandono_habilitado
              ? 'Abandono'
              : 'Cap. máx.';
        lines.push(`    ${qId} -.->|"${dropLabel}"| OUT_DROP`);
      }
    });

    const srvList = obtenerServidoresDelServicio(srv);
    const subs = (srv.servicios_subsiguientes || []).filter(
      (d) => d.servicio_destino_id && Number(d.probabilidad) > 0,
    );
    const totalSubPct = subs.reduce(
      (acc, d) => acc + (Number(d.probabilidad) || 0),
      0,
    );
    const exitPct = Math.max(0, Math.round((100 - totalSubPct) * 100) / 100);

    srvList.forEach((_, sj) => {
      const sId = `S_${si}_${sj}`;
      subs.forEach((der) => {
        const destQueueIds = serviceQueueIdsMap.get(der.servicio_destino_id);
        const destQueueMap = serviceQueueObjMap.get(der.servicio_destino_id);
        if (!destQueueIds || destQueueIds.length === 0) return;

        if (der.modo_ruteo_colas === 'distribucion' && destQueueMap) {
          Object.entries(der.distribucion_colas || {}).forEach(([cId, pct]) => {
            const targetQId = destQueueMap.get(cId);
            if (targetQId && Number(pct) > 0) {
              const effPct =
                Math.round(
                  ((Number(der.probabilidad) * Number(pct)) / 100) * 10,
                ) / 10;
              lines.push(`    ${sId} -->|"${effPct}% Deriv."| ${targetQId}`);
            }
          });
        } else {
          const targetQId =
            (der.cola_destino_id && destQueueMap?.get(der.cola_destino_id)) ||
            destQueueIds[0];
          lines.push(
            `    ${sId} -->|"${der.probabilidad}% Deriv."| ${targetQId}`,
          );
        }
      });

      if (exitPct > 0 || subs.length === 0) {
        lines.push(
          `    ${sId} -->|"${subs.length === 0 ? 100 : exitPct}%"| OUT_OK`,
        );
      }
    });

    // Si el servicio no tiene servidores dedicados, conectar los polivalentes asignados a derivaciones / salida
    if (srvList.length === 0) {
      mtEntries.forEach(({ pId, asigs }) => {
        if (!asigs.some((a) => a.servicio_id === srv.id)) return;
        subs.forEach((der) => {
          const destQueueIds = serviceQueueIdsMap.get(der.servicio_destino_id);
          const destQueueMap = serviceQueueObjMap.get(der.servicio_destino_id);
          if (!destQueueIds || destQueueIds.length === 0) return;

          if (der.modo_ruteo_colas === 'distribucion' && destQueueMap) {
            Object.entries(der.distribucion_colas || {}).forEach(
              ([cId, pct]) => {
                const targetQId = destQueueMap.get(cId);
                if (targetQId && Number(pct) > 0) {
                  const effPct =
                    Math.round(
                      ((Number(der.probabilidad) * Number(pct)) / 100) * 10,
                    ) / 10;
                  lines.push(
                    `    ${pId} -->|"${effPct}% Deriv."| ${targetQId}`,
                  );
                }
              },
            );
          } else {
            const targetQId =
              (der.cola_destino_id && destQueueMap?.get(der.cola_destino_id)) ||
              destQueueIds[0];
            lines.push(
              `    ${pId} -->|"${der.probabilidad}% Deriv."| ${targetQId}`,
            );
          }
        });

        if (exitPct > 0 || subs.length === 0) {
          lines.push(
            `    ${pId} -->|"${subs.length === 0 ? 100 : exitPct}%"| OUT_OK`,
          );
        }
      });
    }
  });

  // Conexiones desde servidores polivalentes hacia colas de servicios asignados
  mtEntries.forEach(({ pId, asigs }) => {
    asigs.forEach((asig) => {
      const qIds = serviceQueueIdsMap.get(asig.servicio_id);
      const qMap = serviceQueueObjMap.get(asig.servicio_id);
      if (!qIds || qIds.length === 0) return;

      const objetivos =
        asig.colas_ids?.length > 0 && qMap
          ? asig.colas_ids.map((cid) => qMap.get(cid)).filter(Boolean)
          : [qIds[0]];

      objetivos.forEach((tQId) => {
        lines.push(`    ${pId} -.->|"Prio ${asig.prioridad}"| ${tQId}`);
      });
    });
  });

  lines.push('');
  lines.push('    class SYS systemBox');
  if (serviceSubgraphIds.length > 0) {
    lines.push(`    class ${serviceSubgraphIds.join(',')} serviceBox`);
  }

  return { dsl: lines.join('\n'), details };
};

/**
 * Vista interactiva del diagrama de colas del sistema alineada exactamente con borrador-diagrama.html:
 * controles de zoom y paneo con arrastre, barra superior de referencia de figuras,
 * diagrama Mermaid y tooltip flotante por elemento (sin descarga ni bloque de código).
 */
export default function SystemDiagramView({ configState }) {
  const {
    simulacion,
    servicios,
    servidoresPolivalentes,
    interrupcionesGlobales,
  } = configState;

  const [zoom, setZoom] = useState(1);
  const [svgHtml, setSvgHtml] = useState('');
  const [errorRender, setErrorRender] = useState(null);
  const [isPanning, setIsPanning] = useState(false);
  const [canPan, setCanPan] = useState(false);
  const [tooltip, setTooltip] = useState({
    visible: false,
    x: 0,
    y: 0,
    title: '',
    rows: [],
  });

  const containerRef = useRef(null);
  const panStateRef = useRef({
    active: false,
    dragging: false,
    startX: 0,
    startY: 0,
    scrollLeft: 0,
    scrollTop: 0,
  });
  const renderCounterRef = useRef(0);

  const { dsl, details } = useMemo(
    () =>
      construirDiagramaYDetalles({
        simulacion,
        servicios,
        servidoresPolivalentes,
        interrupcionesGlobales,
      }),
    [simulacion, servicios, servidoresPolivalentes, interrupcionesGlobales],
  );

  // Render Mermaid SVG
  useEffect(() => {
    let cancelado = false;

    mermaid.initialize({
      startOnLoad: false,
      theme: 'base',
      securityLevel: 'loose',
      flowchart: {
        htmlLabels: true,
        curve: 'linear',
        nodeSpacing: 28,
        rankSpacing: 45,
        padding: 14,
        wrappingWidth: 220,
        useMaxWidth: true,
      },
      themeVariables: {
        fontFamily: '"Geist", system-ui, sans-serif',
        fontSize: '12px',
        primaryColor: '#F4F8F8',
        primaryBorderColor: '#0B3D4A',
        lineColor: '#6B7F84',
      },
    });

    renderCounterRef.current += 1;
    const renderId = `mocasa_queue_mermaid_${renderCounterRef.current}`;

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
          setErrorRender(
            err?.message ||
              `Error al renderizar el diagrama (${LABELS_DISTRIBUCION.exponencial})`,
          );
        }
      });

    return () => {
      cancelado = true;
    };
  }, [dsl]);

  // Aplicar zoom proporcional sobre el <svg> insertado y vincular tooltips al pasar el cursor
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const svgEl = container.querySelector('svg');
    if (svgEl) {
      svgEl.style.width = `${Math.round(zoom * 100)}%`;
      svgEl.style.maxWidth = zoom <= 1 ? '100%' : 'none';
      svgEl.style.height = 'auto';
      svgEl.style.display = 'block';
      svgEl.style.flexShrink = '0';
      svgEl.style.margin = 'auto';
    }

    const scrollable =
      zoom > 1 ||
      container.scrollWidth > container.clientWidth + 4 ||
      container.scrollHeight > container.clientHeight + 4;
    setCanPan(scrollable);

    if (!svgEl) return undefined;

    svgEl.querySelectorAll('.node').forEach((nodeEl) => {
      const dataId = nodeEl.getAttribute('data-id');
      const match = (nodeEl.id || '').match(/^flowchart-([A-Za-z0-9_]+)-\d+$/);
      const key = dataId || (match ? match[1] : null);
      if (key && details[key]) {
        nodeEl.style.cursor = 'pointer';
      }
    });

    return undefined;
  }, [svgHtml, zoom, details]);

  const resolverInfoNodoDesdeEvento = useCallback(
    (target) => {
      const nodeEl = target?.closest?.('.node');
      if (!nodeEl) return null;
      const dataId = nodeEl.getAttribute('data-id');
      const match = (nodeEl.id || '').match(/^flowchart-([A-Za-z0-9_]+)-\d+$/);
      const key = dataId || (match ? match[1] : null);
      return key ? details[key] || null : null;
    },
    [details],
  );

  const handleContainerMouseMove = useCallback(
    (e) => {
      if (panStateRef.current.dragging) return;
      const info = resolverInfoNodoDesdeEvento(e.target);
      if (!info) {
        setTooltip((prev) =>
          prev.visible ? { ...prev, visible: false } : prev,
        );
        return;
      }

      const pad = 14;
      const tooltipW = 288;
      const tooltipH = 140;
      let left = e.clientX + pad;
      let top = e.clientY + pad;
      if (typeof window !== 'undefined') {
        if (left + tooltipW > window.innerWidth - 12) {
          left = e.clientX - tooltipW - pad;
        }
        if (top + tooltipH > window.innerHeight - 12) {
          top = e.clientY - tooltipH - pad;
        }
      }

      setTooltip({
        visible: true,
        x: Math.max(8, left),
        y: Math.max(8, top),
        title: info.title,
        rows: info.rows,
      });
    },
    [resolverInfoNodoDesdeEvento],
  );

  const handleContainerMouseLeave = useCallback(() => {
    setTooltip((prev) => (prev.visible ? { ...prev, visible: false } : prev));
  }, []);

  const ajustarZoom = useCallback((delta) => {
    const container = containerRef.current;
    setZoom((prev) => {
      const next = Math.min(
        ZOOM_MAX,
        Math.max(ZOOM_MIN, Math.round((prev + delta) * 100) / 100),
      );
      if (next === prev || !container) return prev;

      const ratioX =
        container.scrollWidth > container.clientWidth
          ? (container.scrollLeft + container.clientWidth / 2) /
            container.scrollWidth
          : 0.5;
      const ratioY =
        container.scrollHeight > container.clientHeight
          ? (container.scrollTop + container.clientHeight / 2) /
            container.scrollHeight
          : 0.5;

      requestAnimationFrame(() => {
        if (container.scrollWidth > container.clientWidth) {
          container.scrollLeft = Math.max(
            0,
            ratioX * container.scrollWidth - container.clientWidth / 2,
          );
        }
        if (container.scrollHeight > container.clientHeight) {
          container.scrollTop = Math.max(
            0,
            ratioY * container.scrollHeight - container.clientHeight / 2,
          );
        }
      });

      return next;
    });
  }, []);

  const resetZoom = () => {
    setZoom(1);
    if (containerRef.current) {
      containerRef.current.scrollLeft = 0;
      containerRef.current.scrollTop = 0;
    }
  };

  // Zoom con Ctrl/Cmd + Rueda
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    const onWheel = (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      ajustarZoom(e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP);
    };
    container.addEventListener('wheel', onWheel, { passive: false });
    return () => container.removeEventListener('wheel', onWheel);
  }, [ajustarZoom]);

  // Paneo con botón izquierdo (se activa solo al mover >= 3px para no interferir con hover/clics)
  useEffect(() => {
    const onMouseMove = (e) => {
      if (!panStateRef.current.active || !containerRef.current) return;
      const dx = e.clientX - panStateRef.current.startX;
      const dy = e.clientY - panStateRef.current.startY;
      if (!panStateRef.current.dragging) {
        if (Math.hypot(dx, dy) < 3) return;
        panStateRef.current.dragging = true;
        setIsPanning(true);
        setTooltip((prev) =>
          prev.visible ? { ...prev, visible: false } : prev,
        );
      }
      containerRef.current.scrollLeft = panStateRef.current.scrollLeft - dx;
      containerRef.current.scrollTop = panStateRef.current.scrollTop - dy;
    };
    const onMouseUp = () => {
      if (!panStateRef.current.active) return;
      panStateRef.current.active = false;
      panStateRef.current.dragging = false;
      setIsPanning(false);
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('blur', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('blur', onMouseUp);
    };
  }, []);

  const handleMouseDown = (e) => {
    if (e.button !== 0 || !canPan || !containerRef.current) return;
    panStateRef.current = {
      active: true,
      dragging: false,
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: containerRef.current.scrollLeft,
      scrollTop: containerRef.current.scrollTop,
    };
  };

  return (
    <main className='flex-1 w-full max-w-[1360px] mx-auto px-page-margin py-gutter-xl flex flex-col gap-gutter-xl'>
      <section
        aria-labelledby='cfg-diagram-heading'
        className='flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-md'
      >
        <div>
          <h2
            id='cfg-diagram-heading'
            className='font-headline text-[21px] font-semibold tracking-[-0.015em] text-light-on-surface'
          >
            Diagrama de colas del sistema
          </h2>
          <p className='mt-1 font-body text-[13.5px] leading-[1.5] text-light-on-surface-variant max-w-[66ch]'>
            Vista simplificada del sistema, servicios, colas, servidores y
            flujos.
          </p>
        </div>

        <div
          role='group'
          aria-label='Controles de zoom del diagrama'
          className='inline-flex items-center gap-[2px] p-1 bg-white border border-[#E1E9E9] rounded-[12px] shrink-0 self-start sm:self-end'
        >
          <button
            type='button'
            onClick={() => ajustarZoom(-ZOOM_STEP)}
            disabled={zoom <= ZOOM_MIN}
            title='Alejar diagrama'
            aria-label='Alejar diagrama'
            className='inline-flex items-center justify-center min-w-[34px] h-[34px] rounded-[9px] text-[#4E6064] hover:bg-[#F5F9F9] hover:text-[#0B3D4A] disabled:opacity-40 disabled:pointer-events-none transition-colors'
          >
            <span className='material-symbols-outlined text-[18px]'>
              zoom_out
            </span>
          </button>
          <span
            className='min-w-[48px] text-center font-mono text-[12px] text-[#131E20] select-none'
            aria-live='polite'
          >
            {Math.round(zoom * 100)}%
          </span>
          <button
            type='button'
            onClick={() => ajustarZoom(ZOOM_STEP)}
            disabled={zoom >= ZOOM_MAX}
            title='Acercar diagrama'
            aria-label='Acercar diagrama'
            className='inline-flex items-center justify-center min-w-[34px] h-[34px] rounded-[9px] text-[#4E6064] hover:bg-[#F5F9F9] hover:text-[#0B3D4A] disabled:opacity-40 disabled:pointer-events-none transition-colors'
          >
            <span className='material-symbols-outlined text-[18px]'>
              zoom_in
            </span>
          </button>
          <div className='w-px h-5 bg-light-outline-variant mx-1' />
          <button
            type='button'
            onClick={resetZoom}
            disabled={Math.abs(zoom - 1) < 0.001}
            title='Restablecer zoom (100%)'
            aria-label='Restablecer zoom'
            className='inline-flex items-center justify-center gap-[5px] h-[34px] px-3 rounded-[9px] font-label text-label-sm text-[#4E6064] hover:bg-[#F5F9F9] hover:text-[#0B3D4A] disabled:opacity-40 disabled:pointer-events-none transition-colors'
          >
            <span className='material-symbols-outlined text-[16px]'>
              restart_alt
            </span>
            <span>Restablecer</span>
          </button>
        </div>
      </section>

      <section
        aria-label='Diagrama Mermaid del sistema de colas'
        className='bg-white border border-[#E1E9E9] rounded-[16px] shadow-[0_1px_2px_rgba(13,45,52,0.03),0_14px_30px_-26px_rgba(13,45,52,0.28)] p-[18px] flex flex-col gap-gutter-sm'
      >
        {/* Guía de figuras (referencias de componentes) */}
        <div
          role='group'
          aria-label='Guía de figuras'
          className='flex flex-wrap items-center gap-x-[18px] gap-y-[8px] px-1 pb-3 border-b border-[#E1E9E9]'
        >
          {LEYENDA_COMPONENTES.map((item) => (
            <span
              key={item.label}
              className='inline-flex items-center gap-[7px] font-body text-[12px] text-[#4E6064] whitespace-nowrap'
            >
              <span
                aria-hidden='true'
                className='inline-block w-[14px] h-[14px] shrink-0 box-border'
                style={item.shapeStyle}
              />
              <span>{item.label}</span>
            </span>
          ))}
        </div>

        {errorRender ? (
          <div className='p-gutter-xl text-light-error font-body text-body-md'>
            {errorRender}
          </div>
        ) : (
          <div
            ref={containerRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleContainerMouseMove}
            onMouseLeave={handleContainerMouseLeave}
            style={{
              cursor: isPanning ? 'grabbing' : canPan ? 'grab' : 'default',
              userSelect: isPanning ? 'none' : undefined,
            }}
            className='w-full overflow-auto overscroll-contain min-h-[360px]  bg-[#FBFDFD] border border-[#E1E9E9] rounded-[12px] px-[10px] py-[14px] flex'
            dangerouslySetInnerHTML={{ __html: svgHtml }}
          />
        )}

        {tooltip.visible && (
          <div
            role='tooltip'
            style={{ left: `${tooltip.x}px`, top: `${tooltip.y}px` }}
            className='fixed z-50 pointer-events-none w-72 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md shadow-[0_8px_24px_rgba(0,54,66,0.16)] flex flex-col gap-gutter-xs'
          >
            <div className='border-b border-light-surface-container-high pb-gutter-xs'>
              <span className='font-headline text-label-lg text-light-on-surface'>
                {tooltip.title}
              </span>
            </div>
            <div className='flex flex-col gap-1 pt-0.5'>
              {tooltip.rows.map(([k, v], idx) =>
                k ? (
                  <div
                    key={idx}
                    className='flex items-start justify-between gap-3 text-body-sm'
                  >
                    <span className='text-light-on-surface-variant shrink-0'>
                      {k}
                    </span>
                    <span className='font-mono text-mono-sm text-light-on-surface text-right'>
                      {v}
                    </span>
                  </div>
                ) : (
                  <div
                    key={idx}
                    className='text-body-sm text-light-on-surface-variant'
                  >
                    {v}
                  </div>
                ),
              )}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
