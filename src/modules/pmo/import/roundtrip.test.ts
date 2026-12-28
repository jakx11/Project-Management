import { randomUUID } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase } from '../../../shared/db/connection';
import { migrate } from '../../../shared/db/migrations';
import { WEIGHTED_FACTORS, type TeamParams } from '../domain/types';
import { CONTEXT, EXCEL_FIXTURE, PROJECT } from '../export/test-fixtures';
import { exportProjectToXlsx } from '../export/xlsx';
import { createIdService, readPublishedIds } from '../main/ids';
import { readTeamParams, saveTeamParams } from '../main/params';
import { publishedCopyV5Schema } from '../main/published-copy';
import { createPublisher } from '../main/publisher';
import { createProjectRepository, type ProjectRepository } from '../main/repository';
import { pmoMigrations } from '../main/schema';
import { createProjectService, makeBuildCopy, type ProjectService } from '../main/service';
import { COPY_SECTIONS, DEFAULT_SCHEDULE_FIELDS, type Project, type SectionRows } from '../model';
import { summarize } from '../portfolio/aggregate';
import { NO_FILTERS } from '../portfolio/aggregate-types';
import type { PortfolioProject, ProjectContent } from '../portfolio/model';
import { emptySchedule } from '../schedule/types';
import { readWorkbook } from '../portfolio/read-workbook';
import { teamParamsOf } from '../portfolio/team-params';
import { importBooks, sampleProject } from '../portfolio/test-fixtures';
import { readBook } from './read-book';
import { createImportService, type ImportService } from './service';
import { sameProjectData, type AcceptedDifference } from './test-compare';
import type { ImportAction, ImportPreview } from './types';

// T223 — round-trip (AC2) y coherencia con el Tablero (AC13): exportar con la app → leer el libro → crear con la
// importación → `repo.get`, comparado con el origen con el comparador de §5. Dependencias reales (SQLite, carpeta del
// equipo, publicador, `readBook`, `readWorkbook`); solo el cuadro de archivos es falso.
//
// Diferencias aceptadas (§5, R5), cada una con su prueba que la nombra:
//   (a) `controlPoints[].approver`: un aprobador igual al sugerido vuelve como `null` (regla §4.2);
//   (b) grupo de complejidad tecnológica: un `techForced` cuya calificación coincide con la derivada vuelve sin forzar;
//   (c) «Estado del beneficio» libre: vuelve según la regla del lector (que hoy lo conserva tal cual).

const TODAY = '2027-03-01';
const NOW = '2027-03-01T10:00:00.000Z';
const ALL: AcceptedDifference[] = ['approverSuggested', 'techForcedEqualsDerived', 'benefitStatusFree'];

let dir: string;
let team: string;
let db: DatabaseSync;
let repo: ProjectRepository;
let projects: ProjectService;
let importer: ImportService;
let chosen: string[];
let rev: number;

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'pulse-roundtrip-'));
  team = path.join(dir, 'equipo');
  mkdirSync(team);
  chosen = [];
  rev = 0;
  db = openDatabase(path.join(dir, 'pulse.db'));
  const migrated = migrate(db, pmoMigrations);
  if (!migrated.ok) throw new Error(migrated.message);
  repo = createProjectRepository(db, () => NOW);
  const publisher = createPublisher({
    repo,
    destination: () => ({ teamFolder: team, subfolder: 'ana' }),
    now: () => NOW,
    buildCopy: makeBuildCopy({
      currentParams: () => readTeamParams(team).params,
      author: 'ana.perez',
      appVersion: '0.1.0',
      now: () => NOW,
      today: () => TODAY,
    }),
  });
  const ids = createIdService({ repo, readCopies: () => readPublishedIds(team) });
  projects = createProjectService({
    repo,
    ids,
    publisher,
    teamParams: () => readTeamParams(team),
    author: 'ana.perez',
    today: () => TODAY,
  });
  importer = createImportService({
    repo,
    today: () => '2027-03-10',
    ids,
    refresh: (id) => projects.refresh(id),
    unpublish: (id) => publisher.unpublish(id),
    teamParams: () => readTeamParams(team).params,
    hasTeamFolder: () => true,
    readBook,
    chooseWorkbook: () => Promise.resolve(chosen.shift() ?? null),
    revision: () => rev,
    now: () => 0,
    newToken: () => randomUUID(),
  });
});
afterEach(() => {
  if (db.isOpen) db.close();
  rmSync(dir, { recursive: true, force: true });
});

async function inspectFile(file: string): Promise<ImportPreview> {
  chosen.push(file);
  const preview = await importer.inspect({ target: null });
  if (!preview.ok || 'canceled' in preview.value) throw new Error(JSON.stringify(preview));
  return preview.value;
}

/** Importa el proyecto `sourceId` del archivo y devuelve el proyecto como quedó en la base. */
async function importFile(file: string, sourceId: string, action: ImportAction = 'create'): Promise<Project> {
  const preview = await inspectFile(file);
  const applied = importer.apply({
    token: preview.token,
    selections: [{ sourceId, action }],
    continueOnFailure: false,
  });
  if (!applied.ok || applied.value.applied.length !== 1) throw new Error(JSON.stringify(applied));
  rev++;
  return repo.get(applied.value.applied[0]?.id ?? '') as Project;
}

async function exported(project: Project): Promise<string> {
  const file = path.join(dir, `origen-${project.id}.xlsx`);
  const result = await exportProjectToXlsx(project, CONTEXT, file);
  if (!result.ok) throw new Error('no se pudo exportar');
  return file;
}

const pad = (i: number) => String(i + 1).padStart(2, '0');

/** Proyecto grande: Estándar con un ancla en 5 (PC3 y PC5 «+ Comité Directivo»), 40 elementos por lista. */
function bigRows(): SectionRows {
  const base = sampleProject('P-002');
  const n = 40;
  const raid = base.raid[0];
  const test = base.tests[0];
  const benefit = base.benefits[0];
  if (raid === undefined || test === undefined || benefit === undefined)
    throw new Error('sampleProject cambió');
  return {
    general: base.general,
    classification: { ...base.classification, anchors: { ...base.classification.anchors, cyber: 5 } },
    controlPoints: base.controlPoints,
    milestones: Array.from({ length: n }, (_, i) => ({
      milestoneId: `H-${pad(i)}`,
      name: `Hito ${pad(i)}`,
      owner: i % 2 === 0 ? 'Gerente Uno' : null,
      date: '2027-04-01',
      acceptanceCriteria: i % 3 === 0 ? 'Acta' : null,
      status: i % 2 === 0 ? ('Saludable' as const) : ('Completado' as const),
    })),
    raid: Array.from({ length: n }, (_, i) => ({
      ...raid,
      itemId: `R-${pad(i)}`,
      description: `Riesgo ${pad(i)}`,
    })),
    tests: Array.from({ length: n }, (_, i) => ({
      ...test,
      testId: `PR-${pad(i)}`,
      name: `Prueba ${pad(i)}`,
      // CR-07: las dos fechas van y vuelven por el libro, llenas y vacías.
      scheduledDate: i % 2 === 0 ? '2027-04-01' : null,
      executedDate: i % 3 === 0 ? '2027-04-03' : null,
    })),
    benefits: Array.from({ length: n }, (_, i) => ({ ...benefit, name: `Beneficio ${pad(i)}` })),
    schedule: emptySchedule(),
    transfer: null,
    plant: null,
  };
}

/** El origen tal como lo guarda la app (siete PC, listas releídas): se crea en la base y se relee. */
function stored(id: string, rows: SectionRows): Project {
  repo.writeImport([{ kind: 'create', id, data: rows }]);
  rev++;
  return repo.get(id) as Project;
}

/** Exporta el origen guardado, lo quita de la base (sin copia publicada: su ID queda libre) y lo importa con «Crear».
 * Con el origen aún en la base, el mismo libro sale «Sin cambios» (EDGE-2) y no hay nada que crear. */
async function roundTrip(origin: Project): Promise<Project> {
  const file = await exported(origin);
  repo.writeImport([{ kind: 'remove', id: origin.id }]);
  rev++;
  return importFile(file, origin.id);
}

describe('AC2 — round-trip: exportado por la app → importado = el origen (§5)', () => {
  it('AC2: fixtures/excel-exportado-v1/P-001.xlsx vuelve idéntico a su origen, sin ninguna diferencia aceptada', async () => {
    const file = path.join(dir, 'P-001.xlsx');
    copyFileSync(EXCEL_FIXTURE, file);
    const imported = await importFile(file, 'P-001');
    expect(sameProjectData(imported, PROJECT)).toEqual({ equal: true, differences: [] });
  });

  it('AC2: un proyecto grande con un ancla en 5 vuelve idéntico (las sugerencias « + Comité Directivo» no se capturan)', async () => {
    const origin = stored('P-002', bigRows());
    const back = await roundTrip(origin);
    expect(back.milestones).toHaveLength(40);
    expect(sameProjectData(back, origin)).toEqual({ equal: true, differences: [] });
  });

  it('AC2 (a): un aprobador capturado igual al sugerido vuelve como null; solo esa diferencia, aceptada', async () => {
    const rows = bigRows();
    rows.controlPoints = rows.controlPoints.map((p) =>
      p.n === 1 ? { ...p, approver: 'Patrocinador + TI' } : p,
    );
    const origin = stored('P-002', rows);
    const back = await roundTrip(origin);
    expect(sameProjectData(back, origin).differences).toEqual([
      'controlPoints[0].approver: null ≠ "Patrocinador + TI"',
    ]);
    expect(sameProjectData(back, origin, { accept: ['approverSuggested'] }).equal).toBe(true);
  });

  it('AC2 (b): una complejidad tecnológica forzada igual a la derivada vuelve sin forzar; solo esa diferencia, aceptada', async () => {
    const rows = bigRows();
    rows.classification = {
      ...rows.classification,
      techChecklist: [true, true, false, false, false, false],
      techForced: true,
      factors: { ...rows.classification.factors, techComplexity: 3 },
    };
    const origin = stored('P-002', rows);
    const back = await roundTrip(origin);
    expect(sameProjectData(back, origin).differences).toEqual([
      'classification.factors.techComplexity: null ≠ 3',
      'classification.techForced: false ≠ true',
    ]);
    expect(sameProjectData(back, origin, { accept: ['techForcedEqualsDerived'] }).equal).toBe(true);
  });

  it('AC2 (c): un «Estado del beneficio» libre vuelve según el lector (hoy, tal cual: ninguna diferencia)', async () => {
    const rows = bigRows();
    rows.benefits = rows.benefits.map((b, i) => (i === 0 ? { ...b, status: 'Logrado a medias' } : b));
    const origin = stored('P-002', rows);
    const back = await roundTrip(origin);
    expect(back.benefits[0]?.status).toBe('Logrado a medias');
    expect(sameProjectData(back, origin)).toEqual({ equal: true, differences: [] });
  });

  it('AC2: una diferencia fuera de (a)–(c) hace fallar aunque se acepten las tres (alteración a mano)', async () => {
    const origin = stored('P-002', bigRows());
    const back = await roundTrip(origin);
    const altered = structuredClone(back);
    altered.raid[3] = { ...(altered.raid[3] as Project['raid'][number]), owner: 'Alguien más' };
    const result = sameProjectData(altered, origin, { accept: ALL });
    expect(result.equal).toBe(false);
    expect(result.differences).toEqual(['raid[3].owner: "Alguien más" ≠ "Gerente Uno"']);
  });
});

/** Los parámetros del libro como parámetros del equipo (pesos × 100, redondeados para que sumen 100 exactos). */
function paramsOf(content: ProjectContent): TeamParams {
  const params = teamParamsOf(content);
  const weights = Object.fromEntries(
    WEIGHTED_FACTORS.map((f) => [f, Math.round(params.weights[f] * 1e6) / 1e6]),
  ) as TeamParams['weights'];
  return { ...params, weights };
}

describe('AC13 — copia publicada y mismas cifras que el Tablero', () => {
  it('AC13: nivel, salud y próximo PC del importado = summarize del mismo libro, con parámetros del equipo = los del libro', async () => {
    const origin = stored('P-002', bigRows());
    const file = await exported(origin);
    const read = await readWorkbook(readFileSync(file), path.basename(file));
    if ('unreadable' in read) throw new Error(read.unreadable);
    const content = read.projects[0] as ProjectContent;
    expect(saveTeamParams(team, paramsOf(content), 'ana', NOW).ok).toBe(true);

    repo.writeImport([{ kind: 'remove', id: 'P-002' }]);
    rev++;
    const imported = await importFile(file, 'P-002');
    const view = projects.get(imported.id);
    if (view === null) throw new Error('sin vista');
    const portfolio: PortfolioProject = {
      ...content,
      key: content.sourceId,
      source: { file: 'libro.xlsx', label: 'Libro', author: null, updatedAt: NOW, format: 'xlsx' },
      transferDigest: null,
      transferIssue: null,
    };
    const row = summarize([portfolio], { cutoff: TODAY, filters: NO_FILTERS, includeClosed: true }).rows[0];
    if (row === undefined) throw new Error('sin fila');

    const level =
      view.computed.classification.kind === 'classified' ? view.computed.classification.level : null;
    expect(level).not.toBeNull();
    expect(level).toBe(row.level);
    expect(view.computed.health.status).toBe(row.health);
    const next = view.computed.nextControlPoint;
    expect(next?.kind).toBe(row.nextControlPoint.kind);
    expect(next?.kind === 'next' ? next.n : null).toBe(row.nextControlPoint.n);

    const copy: unknown = JSON.parse(
      readFileSync(path.join(team, 'ana', 'pmo-proyecto', `${imported.id}.json`), 'utf8'),
    );
    expect(publishedCopyV5Schema.safeParse(copy).success).toBe(true);
    for (const section of COPY_SECTIONS) {
      const written = (copy as { data: SectionRows }).data[section];
      // Con los valores de siempre (modo «con», sin fechas reales) la copia no escribe esas claves: valen el defecto.
      const filled =
        section === 'general'
          ? { ...DEFAULT_SCHEDULE_FIELDS, ...written }
          : section === 'tests'
            ? (written as object[]).map((t) => ({ scheduledDate: null, executedDate: null, ...t }))
            : written;
      expect(filled).toEqual(imported[section]);
    }
  });

  it('AC10, R6: con parámetros del equipo distintos de los del libro, la vista previa avisa («params»)', async () => {
    const book = await importBooks.customParams();
    const file = path.join(dir, book.name);
    writeFileSync(file, book.bytes);
    const preview = await inspectFile(file);
    expect(preview.projects[0]?.notices.some((n) => n.kind === 'params')).toBe(true);
  });
});
