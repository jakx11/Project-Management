import type { ReactNode } from 'react';
import type {
  BookSection as Section,
  DiffLine,
  ImportAction,
  Line,
  Notice,
  ProjectPreview,
} from '../../../../renderer/api';
import { StateIcon, type Glyph } from '../../../../renderer/ui/icons';
import {
  ACTION_LABELS,
  GROUP_LABELS,
  NOTHING_TO_IMPORT,
  NOTHING_TO_IMPORT_DRAFTS,
  SECTION_LABELS,
  UI_TEXTS,
  diffText,
} from '../../import/reasons';
import { StatePill } from './import-parts';

// Detalle de un proyecto del libro (boceto pmo-importacion, D9, D14). Cuatro grupos plegables en el orden de
// `GROUP_LABELS`, con las líneas por sección y «y N más» al final. Los valores llegan ya recortados y con formato
// es-ES del proceso principal: aquí no se reformatean y siempre se muestran como texto (React escapa todo).

type Group = keyof typeof GROUP_LABELS;
const GROUP_UI: Record<Group, [string, Glyph]> = {
  fills: ['fill', 'fill'],
  adds: ['add', 'plus'],
  differs: ['diff', 'neq'],
  notices: ['note', 'warn'],
};

/** «En la app: X» y «En el Excel: Y» por separado, para resaltar el valor que se conserva. */
function diffParts(app: string, book: string): [string, string] {
  const full = diffText(app, book);
  const sep = diffText('', '').indexOf(' · ');
  const tail = diffText('', book).slice(sep);
  return [full.slice(0, full.length - tail.length), tail.slice(' · '.length)];
}

function bySection<T extends { section: Section }>(lines: T[]): [Section, T[]][] {
  const out: [Section, T[]][] = [];
  for (const line of lines) {
    const last = out[out.length - 1];
    if (last !== undefined && last[0] === line.section) last[1].push(line);
    else out.push([line.section, [line]]);
  }
  return out;
}

function Lines({ lines, diff = false }: { lines: (Line | DiffLine)[]; diff?: boolean }) {
  return (
    <>
      {bySection(lines).map(([section, items], i) => (
        <div key={`${section}-${String(i)}`}>
          <div className="imp-sec">{SECTION_LABELS[section]}</div>
          <ul className="imp-lines">
            {items.map((l, j) => (
              <li className="imp-line" key={`${l.label}-${String(j)}`}>
                <span className="k">{l.label}</span>
                <span className="v">
                  {diff && 'app' in l ? (
                    <DiffValue app={l.app} book={l.book} />
                  ) : 'value' in l ? (
                    l.value
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

function DiffValue({ app, book }: { app: string; book: string }) {
  const [keep, other] = diffParts(app, book);
  return (
    <>
      <span className="keep">{keep}</span> · <span className="other">{other}</span>
    </>
  );
}

function Notices({ notices }: { notices: Notice[] }) {
  return (
    <ul className="imp-notes">
      {notices.map((n, i) => (
        <li className={n.kind === 'draft' ? 'hot' : undefined} key={`${String(i)}-${n.text}`}>
          <StateIcon glyph={n.kind === 'draft' ? 'warn' : 'wait'} />
          <span>{n.text}</span>
        </li>
      ))}
    </ul>
  );
}

function GroupBox({ kind, project: p, open }: { kind: Group; project: ProjectPreview; open: boolean }) {
  const list = p[kind];
  const more = p.truncated[kind];
  const total = list.length + more;
  if (total === 0) return null;
  const hot = kind === 'notices' && p.notices.some((n) => n.kind === 'draft');
  const [cls, glyph] = GROUP_UI[kind];
  let body: ReactNode;
  if (kind === 'notices') body = <Notices notices={p.notices} />;
  else if (kind === 'differs')
    body = (
      <>
        <p className="imp-intro">{UI_TEXTS.differsIntro}</p>
        <Lines lines={p.differs} diff />
      </>
    );
  else body = <Lines lines={p[kind]} />;
  return (
    <details className="imp-g" open={open || hot}>
      <summary>
        <span className={`gi ${cls}${hot ? ' hot' : ''}`}>
          <StateIcon glyph={glyph} size={12} />
        </span>
        <span>{GROUP_LABELS[kind]}</span> <span className="n">{total}</span>
        <svg className="chev" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
          <path
            d="M3.5 5.5 7 9l3.5-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </summary>
      <div className="gbody">
        {body}
        {more > 0 ? <div className="imp-more">{UI_TEXTS.more(more)}</div> : null}
      </div>
    </details>
  );
}

function SummaryCounts({ summary }: { summary: Record<Section, number> }) {
  return (
    <div role="group" aria-label={UI_TEXTS.bringsThisData}>
      <dl className="imp-sum">
        {(Object.keys(SECTION_LABELS) as Section[]).map((section) => {
          const n = summary[section];
          return (
            <div key={section}>
              <dt>{SECTION_LABELS[section]}</dt>
              {n === 0 ? (
                <dd className="zero">
                  <span aria-hidden="true">—</span>
                  <span className="imp-sr">0</span>
                </dd>
              ) : (
                <dd>{n}</dd>
              )}
            </div>
          );
        })}
      </dl>
    </div>
  );
}

function chosenLabel(p: ProjectPreview, choice: ImportAction | null): string {
  if (choice === null) return UI_TEXTS.doNotImport;
  if (choice === 'newId') return ACTION_LABELS.newId(p.proposedId ?? '');
  return choice === 'complete' ? ACTION_LABELS.complete : ACTION_LABELS.create;
}

/** Los avisos que vienen del libro mismo; los demás (borrador, IDs, repetidos al fusionar) son de completar. */
const BOOK_NOTICES: ReadonlySet<Notice['kind']> = new Set(['quality', 'params']);
const NO_TRUNCATION = { fills: 0, adds: 0, differs: 0, notices: 0 };

/**
 * «Ya existe» con «Crear con ID nuevo»: la vista previa trae lo de completar, pero se crearía un proyecto aparte con
 * todo el libro. Se muestra lo de crear: los conteos de `summary` y solo los avisos del libro. Los avisos recortados
 * («y N más») se omiten porque no se sabe de cuál grupo eran.
 */
const asCreated = (p: ProjectPreview): ProjectPreview => ({
  ...p,
  fills: [],
  adds: [],
  differs: [],
  notices: p.notices.filter((n) => BOOK_NOTICES.has(n.kind)),
  truncated: NO_TRUNCATION,
});

export function ImportDetail({
  project: shown,
  choice = null,
  mode = 'create',
  id = 'imp-detalle',
}: {
  project: ProjectPreview;
  /** Lo elegido en la lista para este proyecto (`null` = «No importar»). */
  choice?: ImportAction | null;
  /** En modo completar no hay elección que mostrar (D14). */
  mode?: 'create' | 'complete';
  id?: string;
}) {
  // «Nuevo», «ID ocupado» y «Crear con ID nuevo» crean un proyecto aparte: arriba los conteos y las listas plegadas.
  const newIdOnExisting = shown.state === 'exists' && choice === 'newId';
  const p = newIdOnExisting ? asCreated(shown) : shown;
  const creates = p.state === 'new' || p.state === 'conflict' || newIdOnExisting;
  let lead: ReactNode = null;
  if (p.state === 'invalid') lead = p.reason;
  // «Sin cambios» por un borrador sin guardar: no es que la app ya lo tenga todo (reservas T238). Decide la marca del
  // plan, como la pantalla, y no la lista de avisos, que se recorta a 200.
  else if (p.state === 'upToDate')
    lead = p.draftBlocked === true ? NOTHING_TO_IMPORT_DRAFTS : NOTHING_TO_IMPORT;
  else if (mode === 'create') {
    lead =
      p.state === 'new' ? (
        `${UI_TEXTS.bringsThisData}:`
      ) : (
        <>
          {UI_TEXTS.chosen}: <strong>{chosenLabel(p, choice)}</strong>.
          {choice === 'newId' ? ` ${UI_TEXTS.newIdNote}` : ''}
        </>
      );
  }
  const groups: ReactNode =
    p.state === 'invalid' ? null : creates ? (
      <>
        <GroupBox kind="fills" project={p} open={false} />
        <GroupBox kind="adds" project={p} open={false} />
        <GroupBox kind="notices" project={p} open />
      </>
    ) : (
      <>
        <GroupBox kind="fills" project={p} open />
        <GroupBox kind="adds" project={p} open />
        <GroupBox kind="differs" project={p} open />
        <GroupBox kind="notices" project={p} open />
      </>
    );
  return (
    <section className="panel detail" id={id} tabIndex={-1} aria-labelledby={`${id}-h`}>
      <div className="detail-h">
        <h2 id={`${id}-h`}>
          <span className="mono">{p.sourceId}</span>
          {p.name}
        </h2>
        <StatePill state={p.state} />
      </div>
      {lead === null ? null : <p className="lead-sub">{lead}</p>}
      {creates && p.summary !== undefined ? <SummaryCounts summary={p.summary} /> : null}
      {groups}
    </section>
  );
}
