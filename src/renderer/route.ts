import { useEffect, useState } from 'react';

// Rutas por `#`: la app es un solo documento (file://), sin servidor. Cada pantalla de los bocetos tiene la suya.

export type Route =
  | { name: 'projects' }
  | { name: 'folder' }
  | { name: 'portfolio' }
  | { name: 'params' }
  | { name: 'recover' }
  | { name: 'project'; id: string; tab: string; sub?: string }
  /** Importar desde Excel (boceto pmo-importacion, D3): `target` null = crear; un ID = completar ese proyecto. */
  | { name: 'import'; target: string | null };

export const TABS = [
  'resumen',
  'clasificacion',
  'pc',
  'levantamiento',
  'cronograma',
  'hitos',
  'raid',
  'pruebas',
  'beneficios',
  'transferencia',
  'datos',
] as const;
export type Tab = (typeof TABS)[number];

export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const [head, id, tab] = parts;
  if (head === 'carpeta') return { name: 'folder' };
  if (head === 'portafolio') return { name: 'portfolio' };
  if (head === 'parametros') return { name: 'params' };
  if (head === 'recuperar') return { name: 'recover' };
  if (head === 'importar') return { name: 'import', target: null };
  if (head === 'p' && id !== undefined && /^P-\d{3}$/.test(id)) {
    if (tab === 'importar') return { name: 'import', target: id };
    // Lo que sigue a la pestaña es su sub-ruta: `levantamiento/checklist/3`.
    const sub = parts.slice(3).join('/');
    return {
      name: 'project',
      id,
      tab: TABS.includes(tab as Tab) ? (tab as string) : 'resumen',
      ...(sub === '' ? {} : { sub }),
    };
  }
  return { name: 'projects' };
}

export const hrefOf = {
  projects: '#/',
  folder: '#/carpeta',
  portfolio: '#/portafolio',
  params: '#/parametros',
  recover: '#/recuperar',
  project: (id: string, tab: string = 'resumen', sub?: string) =>
    `#/p/${id}/${tab}${sub === undefined ? '' : `/${sub}`}`,
  /** `null` = importar proyectos nuevos; un ID = completar ese proyecto desde Excel. */
  import: (target: string | null) => (target === null ? '#/importar' : `#/p/${target}/importar`),
};

export function useRoute(): Route {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return parseRoute(hash);
}

export const go = (href: string) => {
  window.location.hash = href;
};
