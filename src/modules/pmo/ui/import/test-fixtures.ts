import type { ImportPreview, ImportResult, ProjectPreview } from '../../../../renderer/api';
import { invalidReason, noticeDraft, noticeWeights } from '../../import/reasons';

// Datos ficticios de las pruebas de la importación, los del boceto aprobado (G2): un libro de colaborador con seis
// proyectos; en la app P-012 y P-014; en la carpeta del equipo, P-016 publicado por otra persona.

const EMPTY = { fills: 0, adds: 0, differs: 0, notices: 0 };
const SUMMARY = {
  general: 9,
  classification: 10,
  controlPoints: 7,
  milestones: 6,
  raid: 4,
  tests: 0,
  benefits: 2,
};

export const preview = (
  patch: Partial<ProjectPreview> & Pick<ProjectPreview, 'sourceId'>,
): ProjectPreview => ({
  name: `Proyecto ${patch.sourceId}`,
  state: 'new',
  choices: ['create'],
  fills: [],
  adds: [],
  differs: [],
  notices: [],
  truncated: EMPTY,
  ...patch,
});

export const P018 = preview({
  sourceId: 'P-018',
  name: 'Renovación de la red OT de la Subestación Norte',
  summary: SUMMARY,
  fills: [{ section: 'general', label: 'Nombre', value: 'Renovación de la red OT de la Subestación Norte' }],
  notices: [{ kind: 'params', text: 'Los rangos de presupuesto o duración del libro son distintos.' }],
});

export const P019 = preview({
  sourceId: 'P-019',
  name: 'Telemetría de medidores AMI, fase 2',
  summary: { ...SUMMARY, tests: 3 },
});

export const P014 = preview({
  sourceId: 'P-014',
  name: 'Modernización SCADA Planta Umaña',
  state: 'exists',
  choices: ['complete', 'newId'],
  proposedId: 'P-020',
  summary: SUMMARY,
  fills: [
    { section: 'general', label: 'Patrocinador', value: 'Gerencia de Generación' },
    { section: 'controlPoints', label: 'PC3 · Fecha planificada', value: '2026-12-15' },
  ],
  adds: [{ section: 'milestones', label: 'H-02', value: 'Pruebas FAT del SCADA' }],
  differs: [{ section: 'milestones', label: 'H-01 · Fecha', app: '2026-10-30', book: '2026-11-15' }],
  notices: [
    { kind: 'params', text: noticeWeights() },
    { kind: 'draft', text: noticeDraft('raid') },
  ],
});

export const P016 = preview({
  sourceId: 'P-016',
  name: 'Segmentación de red OT/IT',
  state: 'conflict',
  choices: ['newId'],
  proposedId: 'P-021',
  summary: SUMMARY,
});

export const P012 = preview({
  sourceId: 'P-012',
  name: 'Respaldo eléctrico del Centro de Datos',
  state: 'upToDate',
  choices: [],
});

export const PRJ07 = preview({
  sourceId: 'PRJ-07',
  name: 'Piloto de mantenimiento predictivo',
  state: 'invalid',
  choices: [],
  reason: invalidReason({ kind: 'idFormat', id: 'PRJ-07' }),
});

export const BOOK: ProjectPreview[] = [P012, P014, P016, P018, P019, PRJ07];

export const importPreview = (patch: Partial<ImportPreview> = {}): ImportPreview => ({
  token: 'tok-1',
  file: 'PULSE_Proyectos_LAndino.xlsx',
  mode: 'create',
  bookWarnings: [],
  projects: BOOK,
  nothingToImport: false,
  draftBlocked: 0,
  ...patch,
});

export const importResult = (patch: Partial<ImportResult> = {}): ImportResult => ({
  applied: [],
  failed: [],
  notApplied: [],
  undoAvailable: false,
  ...patch,
});
