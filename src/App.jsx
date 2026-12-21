import { useState } from 'react';
import { gestorSimulacion } from './services';
import { useSimulationConfig } from './hooks';
import AppHeader from './components/layout/AppHeader';
import ConfiguracionView from './components/configuracion/ConfiguracionView';
import SystemDiagramView from './components/diagrama/SystemDiagramView';
import ResultadosView from './components/resultados/ResultadosView';
import VectorEstadoView from './components/vector/VectorEstadoView';

export default function App() {
  const configState = useSimulationConfig();
  const [vistaActiva, setVistaActiva] = useState('configuracion');
  const [resultados, setResultados] = useState(null);
  const [configEjecutada, setConfigEjecutada] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleRunSimulation = (data) => {
    setIsLoading(true);
    setError(null);

    try {
      const resultadosSimulacion = gestorSimulacion(data);
      setResultados(resultadosSimulacion);
      setConfigEjecutada(data);
      setVistaActiva('resultados');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error('Error durante la simulación:', err);
      setError(
        'Ocurrió un error al procesar la simulación. Por favor, revisa los parámetros e intenta de nuevo.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleCambiarVista = (vista) => {
    setVistaActiva(vista);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const ultimaFilaSimulacion = resultados?.filas?.length
    ? resultados.filas[resultados.filas.length - 1]?.simulacion ?? 0
    : 0;

  return (
    <div className='min-h-screen flex flex-col bg-light-surface text-light-on-surface'>
      <AppHeader
        vistaActiva={vistaActiva}
        onCambiarVista={handleCambiarVista}
        hayResultados={Boolean(resultados)}
      />

      {error && (
        <div className='w-full max-w-[1360px] mx-auto px-page-margin pt-gutter-lg'>
          <div
            role='alert'
            className='rounded border border-light-error/30 bg-light-error-container text-light-on-error-container px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md'
          >
            <div className='flex items-center gap-gutter-sm'>
              <span
                className='material-symbols-outlined text-[20px]'
                aria-hidden='true'
              >
                error
              </span>
              <span className='font-body text-body-md'>{error}</span>
            </div>
            <button
              type='button'
              onClick={() => setError(null)}
              aria-label='Cerrar mensaje de error'
              className='text-light-on-error-container hover:opacity-75'
            >
              <span
                className='material-symbols-outlined text-[18px]'
                aria-hidden='true'
              >
                close
              </span>
            </button>
          </div>
        </div>
      )}

      {vistaActiva === 'configuracion' && (
        <ConfiguracionView
          configState={configState}
          isDisabled={isLoading}
          onRunSimulation={handleRunSimulation}
        />
      )}

      {vistaActiva === 'diagrama' && (
        <SystemDiagramView configState={configState} />
      )}

      {vistaActiva === 'resultados' && resultados && (
        <ResultadosView
          resultados={resultados}
          configuracion={configEjecutada}
          filasSimuladasCount={ultimaFilaSimulacion}
        />
      )}

      {vistaActiva === 'vector' && resultados && (
        <VectorEstadoView
          cabeceras={resultados.cabeceras}
          filas={resultados.filas}
        />
      )}
    </div>
  );
}
