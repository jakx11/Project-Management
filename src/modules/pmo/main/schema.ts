import type { Migration } from '../../../shared/db/migrations';

// Esquema PMO. Guarda solo lo capturado (plan §2): nada calculado, salvo la instantánea de parámetros usados
// y el último nivel, que pide el aviso de CA-27 y la copia publicada.

const rating = (column: string): string => `${column} INTEGER CHECK (${column} BETWEEN 1 AND 5)`;

const V1 = `
CREATE TABLE project (
  id TEXT PRIMARY KEY CHECK (id GLOB 'P-[0-9][0-9][0-9]'),
  name TEXT NOT NULL,
  business_owner TEXT,
  it_business_partner TEXT,
  project_manager TEXT,
  sponsor TEXT,
  location TEXT,
  phase TEXT,
  status TEXT,
  start_date TEXT,
  planned_end_date TEXT,
  approved_budget_usd REAL,
  executed_budget_usd REAL,
  schedule_progress_pct REAL,
  pending_decision TEXT,
  status_comment TEXT,
  project_type TEXT,
  publication_status TEXT NOT NULL DEFAULT 'Pendiente de publicar'
    CHECK (publication_status IN ('Publicado', 'Pendiente de publicar')),
  last_published_at TEXT,
  params_snapshot TEXT,
  last_level TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE classification (
  project_id TEXT PRIMARY KEY REFERENCES project (id) ON DELETE CASCADE ON UPDATE CASCADE,
  ${rating('business_impact')},
  ${rating('tech_complexity')},
  ${rating('implementation_complexity')},
  ${rating('dependencies')},
  ${rating('operational_criticality')},
  ${rating('areas_involved')},
  ${rating('vendor_count')},
  ${rating('residual_risk')},
  ${rating('cyber')},
  ${rating('ot')},
  ${rating('regulatory')},
  ${rating('continuity')}
) STRICT;

CREATE TABLE control_point (
  project_id TEXT NOT NULL REFERENCES project (id) ON DELETE CASCADE ON UPDATE CASCADE,
  n INTEGER NOT NULL CHECK (n BETWEEN 1 AND 7),
  planned_date TEXT,
  actual_date TEXT,
  decision TEXT NOT NULL DEFAULT 'Pendiente',
  approver TEXT,
  cyber_ot_conformity TEXT NOT NULL DEFAULT 'No aplica',
  notes TEXT,
  PRIMARY KEY (project_id, n)
) STRICT;

CREATE TABLE milestone (
  project_id TEXT NOT NULL REFERENCES project (id) ON DELETE CASCADE ON UPDATE CASCADE,
  position INTEGER NOT NULL,
  milestone_id TEXT,
  name TEXT NOT NULL,
  owner TEXT,
  date TEXT,
  acceptance_criteria TEXT,
  status TEXT,
  PRIMARY KEY (project_id, position)
) STRICT;

CREATE TABLE raid_item (
  project_id TEXT NOT NULL REFERENCES project (id) ON DELETE CASCADE ON UPDATE CASCADE,
  position INTEGER NOT NULL,
  item_id TEXT,
  type TEXT NOT NULL,
  description TEXT,
  ${rating('probability')},
  ${rating('impact')},
  affected_anchor TEXT CHECK (affected_anchor IN ('cyber', 'ot', 'regulatory', 'continuity')),
  owner TEXT,
  mitigation TEXT,
  trigger_event TEXT,
  contingency TEXT,
  review_date TEXT,
  status TEXT,
  PRIMARY KEY (project_id, position)
) STRICT;

CREATE TABLE test_case (
  project_id TEXT NOT NULL REFERENCES project (id) ON DELETE CASCADE ON UPDATE CASCADE,
  position INTEGER NOT NULL,
  test_id TEXT,
  name TEXT NOT NULL,
  result TEXT,
  severity TEXT,
  comment TEXT,
  PRIMARY KEY (project_id, position)
) STRICT;

CREATE TABLE benefit (
  project_id TEXT NOT NULL REFERENCES project (id) ON DELETE CASCADE ON UPDATE CASCADE,
  position INTEGER NOT NULL,
  name TEXT NOT NULL,
  type TEXT,
  kpi TEXT,
  baseline REAL,
  target REAL,
  measurement_date TEXT,
  actual REAL,
  status TEXT,
  PRIMARY KEY (project_id, position)
) STRICT;

CREATE TABLE draft (
  form_key TEXT PRIMARY KEY,
  field_values TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE preference (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
) STRICT;
`;

// v2: lista de verificación de Complejidad tecnológica. `tech_checklist` = seis 0/1 (NULL = sin evaluar);
// `tech_forced` = el puntaje es el valor manual de `tech_complexity`. Sin pérdida: todo proyecto que ya tenía
// valor manual pasa a «forzado» con ese mismo valor, así que ningún nivel calculado cambia.
const V2 = `
ALTER TABLE classification ADD COLUMN tech_checklist TEXT
  CHECK (tech_checklist IS NULL OR tech_checklist GLOB '[01][01][01][01][01][01]');
ALTER TABLE classification ADD COLUMN tech_forced INTEGER NOT NULL DEFAULT 0 CHECK (tech_forced IN (0, 1));
UPDATE classification SET tech_forced = 1 WHERE tech_complexity IS NOT NULL;
`;

// v3: cronograma del proyecto (plan pmo-cronograma §4.1 y §4.5). **Solo agrega tablas**: no toca ninguna de las
// existentes ni mueve datos. Los hitos (`milestone`) y el % de avance (`project.schedule_progress_pct`) capturados
// a mano siguen donde están y pasan a ser la *referencia* (CR-18). Nada calculado se guarda (estado, peso, avance).
// Forma en la tabla, como en las demás; las reglas de negocio las valida el servicio.
const V3 = `
CREATE TABLE schedule (
  project_id TEXT PRIMARY KEY REFERENCES project (id) ON DELETE CASCADE ON UPDATE CASCADE,
  cutoff_date TEXT,
  baseline_version TEXT,
  baseline_date TEXT,
  has_baseline INTEGER NOT NULL DEFAULT 0 CHECK (has_baseline IN (0, 1))
) STRICT;

CREATE TABLE schedule_task (
  project_id TEXT NOT NULL REFERENCES project (id) ON DELETE CASCADE ON UPDATE CASCADE,
  position INTEGER NOT NULL,
  task_id TEXT NOT NULL CHECK (length(trim(task_id)) > 0),
  phase INTEGER NOT NULL CHECK (phase BETWEEN 1 AND 7),
  activity TEXT NOT NULL,
  owner TEXT,
  front TEXT,
  is_milestone INTEGER NOT NULL DEFAULT 0 CHECK (is_milestone IN (0, 1)),
  depends_on TEXT,
  duration_days INTEGER CHECK (duration_days IS NULL OR duration_days >= 0),
  planned_start TEXT,
  planned_end TEXT,
  actual_start TEXT,
  actual_end TEXT,
  baseline_start TEXT,
  baseline_end TEXT,
  progress_pct REAL CHECK (progress_pct IS NULL OR progress_pct BETWEEN 0 AND 100),
  notes TEXT,
  acceptance_criteria TEXT,
  PRIMARY KEY (project_id, position)
) STRICT;

-- El ID de tarea es único por proyecto, sin contar espacios de los lados ni mayúsculas (CR-21).
CREATE UNIQUE INDEX schedule_task_id_unique ON schedule_task (project_id, lower(trim(task_id)));

CREATE TABLE schedule_key_date (
  project_id TEXT NOT NULL REFERENCES project (id) ON DELETE CASCADE ON UPDATE CASCADE,
  position INTEGER NOT NULL,
  name TEXT NOT NULL,
  planned_date TEXT,
  actual_date TEXT,
  linked_task_id TEXT,
  PRIMARY KEY (project_id, position)
) STRICT;
`;

// v4: transferencia y cierre del proyecto (plan pmo-transferencia-cierre §4.5). **Solo agrega una tabla**: no toca
// ninguna existente ni mueve datos. El documento completo se guarda validado como texto JSON, una fila por proyecto;
// ningún proyecto tiene transferencia hasta guardarla. Las reglas de negocio las valida el servicio.
const V4 = `
CREATE TABLE transfer (
  project_id TEXT PRIMARY KEY REFERENCES project (id) ON DELETE CASCADE ON UPDATE CASCADE,
  document TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;
`;

// v5: modo de cronograma y fechas reales del proyecto (spec pmo-v1-2-cambios S7). **Solo agrega columnas** a `project`:
// ningún dato se mueve ni se borra; todo proyecto existente queda en `con` (como siempre trabajó) y sin fechas reales.
const V5 = `
ALTER TABLE project ADD COLUMN schedule_mode TEXT NOT NULL DEFAULT 'con' CHECK (schedule_mode IN ('con', 'sin'));
ALTER TABLE project ADD COLUMN actual_start_date TEXT;
ALTER TABLE project ADD COLUMN actual_end_date TEXT;
`;

// v6: Levantamiento de Plantas Nuevas (plan plantas-levantamiento §3). **Solo agrega una tabla**: un documento JSON
// validado por proyecto, como la transferencia. Un proyecto es planta si tiene fila aquí.
const V6 = `
CREATE TABLE plant (
  project_id TEXT PRIMARY KEY REFERENCES project (id) ON DELETE CASCADE ON UPDATE CASCADE,
  document TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;
`;

// v7: fechas de las pruebas (spec cambios-2-4). Columnas anulables: las pruebas existentes quedan sin fecha.
const V7 = `
ALTER TABLE test_case ADD COLUMN scheduled_date TEXT;
ALTER TABLE test_case ADD COLUMN executed_date TEXT;
`;

// v8: historial del avance (spec reportes-gerencia, CR-05). **Solo agrega una tabla**: un registro por proyecto y día.
const V8 = `
CREATE TABLE schedule_history (
  project_id TEXT NOT NULL REFERENCES project (id) ON DELETE CASCADE ON UPDATE CASCADE,
  day TEXT NOT NULL,
  planned_pct REAL CHECK (planned_pct IS NULL OR planned_pct BETWEEN 0 AND 100),
  actual_pct REAL NOT NULL CHECK (actual_pct BETWEEN 0 AND 100),
  PRIMARY KEY (project_id, day)
) STRICT;
`;

/** Migraciones del módulo PMO, en orden. v0 = base vacía (no hay versión anterior con datos). */
export const pmoMigrations: readonly Migration[] = [
  { version: 1, description: 'esquema inicial del proyecto PMO', up: (db) => db.exec(V1) },
  {
    version: 2,
    description: 'lista de verificación de Complejidad tecnológica (los valores manuales pasan a «forzado»)',
    up: (db) => db.exec(V2),
  },
  {
    version: 3,
    description: 'cronograma del proyecto (tablas nuevas; hitos y % capturados quedan como referencia)',
    up: (db) => db.exec(V3),
  },
  {
    version: 4,
    description:
      'transferencia y cierre del proyecto (tabla nueva; ningún proyecto tiene transferencia hasta guardarla)',
    up: (db) => db.exec(V4),
  },
  {
    version: 5,
    description:
      'modo de cronograma (con/sin) y fechas reales del proyecto (columnas nuevas; todo proyecto existente queda «con»)',
    up: (db) => db.exec(V5),
  },
  {
    version: 6,
    description: 'Levantamiento de Plantas Nuevas (tabla nueva; ningún proyecto existente es planta)',
    up: (db) => db.exec(V6),
  },
  {
    version: 7,
    description: 'fechas programada y de ejecución de las pruebas (las existentes quedan sin fecha)',
    up: (db) => db.exec(V7),
  },
  {
    version: 8,
    description: 'historial del avance del cronograma (tabla nueva; empieza vacía)',
    up: (db) => db.exec(V8),
  },
];
