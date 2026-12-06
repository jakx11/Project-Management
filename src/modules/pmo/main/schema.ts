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

/** Migraciones del módulo PMO, en orden. v0 = base vacía (no hay versión anterior con datos). */
export const pmoMigrations: readonly Migration[] = [
  { version: 1, description: 'esquema inicial del proyecto PMO', up: (db) => db.exec(V1) },
  {
    version: 2,
    description: 'lista de verificación de Complejidad tecnológica (los valores manuales pasan a «forzado»)',
    up: (db) => db.exec(V2),
  },
];
