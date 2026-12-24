import raw from '../catalog/catalog.json';

// Textos oficiales del protocolo de Plantas Nuevas (extraídos a `catalog/catalog.json`; no se escriben aquí).

export interface CatalogItem {
  id: string;
  t: string;
  tipo: 'Acción' | 'Compuerta';
  rol: string;
}

export interface CatalogStep {
  n: number;
  nombre: string;
  corto: string;
  aprueba: string;
  fk: string[];
  items: CatalogItem[];
}

export interface CatalogQuestion {
  id: string;
  q: string;
  pasos: string;
  /** `proy` = sale de «Proyecto»; `pers` = conteo de «Personal y equipos»; el resto se responde. */
  kind: 'proy' | 'pers' | 'list' | 'texto' | 'f2';
  opts?: string[];
}

export interface CatalogRequirement {
  id: string;
  area: string;
  req: string;
  origen: string;
  prio: string;
  verif: string;
}

export interface CatalogEquipment {
  id: string;
  tipo: string;
  ubic: string;
  cant: number | '';
  cap: string;
  marca: string;
  cobre: number | '';
  fibra: number | '';
  poe: string;
  red: string;
  comp: string;
  prov: string;
  est: string;
  desc: string;
  notas: string;
}

export interface Catalog {
  proyecto: { k: string; t: string }[];
  fechas: { k: string; f: string; paso: string; comp: string }[];
  cuest: { bloque: string; preguntas: CatalogQuestion[] }[];
  steps: CatalogStep[];
  areas: string[];
  reqs: CatalogRequirement[];
  roles: string[];
  tipos: string[];
  modalidades: string[];
  equipos: CatalogEquipment[];
  eq: { tipos: string[]; ubic: string[]; red: string[]; prov: string[]; est: string[]; sn: string[] };
  pers: { origen: string[]; equipo: string[]; estado: string[] };
  tic: { estado: string[]; enc: string[]; redes: string[] };
}

export const CATALOG = raw as unknown as Catalog;
