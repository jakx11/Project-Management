import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Client } from '../../../../renderer/api';
import { resolveVigentes } from '../../portfolio/aggregate';
import type { LoadResult, PortfolioProject } from '../../portfolio/model';

/** Cada cuánto se vuelve a leer la carpeta mientras el Tablero está abierto (plan §4). */
export const REFRESH_MS = 3 * 60 * 1000;

export type LoadFailure = 'NoTeamFolder' | 'Unavailable' | 'Failed';

export interface PortfolioSnapshot {
  /** Última lectura buena; `null` si nunca la hubo o si la carpeta dejó de estar configurada. */
  data: LoadResult | null;
  /** Instante de esa lectura. */
  readAt: Date | null;
  /** Hay una lectura en curso. */
  loading: boolean;
  /** Por qué falló la última lectura; `null` si salió bien. Con `data` presente, se conservan los datos. */
  failure: LoadFailure | null;
}

const START: PortfolioSnapshot = { data: null, readAt: null, loading: true, failure: null };

/**
 * Carga del Tablero: al abrir, al volver a la ventana y cada 3 minutos. Una sola lectura a la vez (si hay una en
 * curso, pedir otra no hace nada); si falla, se conserva la última buena. El renderer nunca toca el disco: solo
 * pide `portfolio.load()` al proceso principal.
 */
export function usePortfolio(client: Client): PortfolioSnapshot & { refresh: () => void } {
  const [snapshot, setSnapshot] = useState<PortfolioSnapshot>(START);
  const inFlight = useRef(false);
  const mounted = useRef(true);

  const refresh = useCallback(() => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSnapshot((s) => ({ ...s, loading: true }));
    const done = (next: (s: PortfolioSnapshot) => PortfolioSnapshot) => {
      inFlight.current = false;
      if (mounted.current) setSnapshot(next);
    };
    client.portfolio.load().then(
      (result) => {
        if (result.ok) {
          done(() => ({ data: result.value, readAt: new Date(), loading: false, failure: null }));
        } else if (result.code === 'NoTeamFolder') {
          done(() => ({ data: null, readAt: null, loading: false, failure: 'NoTeamFolder' }));
        } else {
          const failure = result.code === 'Unavailable' ? 'Unavailable' : 'Failed';
          done((s) => ({ ...s, loading: false, failure }));
        }
      },
      () => done((s) => ({ ...s, loading: false, failure: 'Failed' })),
    );
  }, [client]);

  useEffect(() => {
    mounted.current = true;
    refresh();
    const timer = window.setInterval(refresh, REFRESH_MS);
    const onFocus = () => refresh();
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      mounted.current = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh]);

  return { ...snapshot, refresh };
}

/**
 * Los proyectos de la lectura con sus hitos y su % vigentes al corte (CR-14 a CR-16), memorizados: se recalculan solo
 * al cambiar la lectura o el corte, no en cada pintado. El corte es del Tablero (su control), por eso se pasa aquí.
 */
export function useResolvedProjects(data: LoadResult | null, cutoff: string): PortfolioProject[] {
  return useMemo(() => (data === null ? [] : resolveVigentes(data.projects, cutoff)), [data, cutoff]);
}
