import { useId, type ReactNode } from 'react';
import { StateIcon } from '../../../../renderer/ui/icons';
import { Pill } from '../../../../renderer/ui/Pill';
import type { ProjectRow } from '../../portfolio/aggregate-types';
import type { FileInfo, LoadResult, PortfolioProject } from '../../portfolio/model';
import {
  STALE_AFTER_DAYS,
  daysAgo,
  safeFileName,
  safeReason,
  staleDays,
  stampOf,
  supersededFiles,
} from './DataTabModel';
import { dataNotices, duplicateIds, plural } from './portfolio-state';
import type { TabProps } from './tab-types';
import './DataTab.css';

// Pestaña Datos del Tablero (T118; boceto aprobado 2026-12-06; AC1, AC3, AC4). Solo lectura: dice qué archivos se
// leyeron, cuáles no y por qué, y los avisos de calidad. Lista los mismos tres grupos que cuenta la pestaña
// (`dataNoticeCount`): archivos ilegibles, avisos de la lectura y avisos de cada proyecto. Nunca una ruta técnica.

const FORMAT_LABEL: Record<FileInfo['format'], string> = {
  xlsx: 'Libro Excel (.xlsx)',
  json: 'Copia publicada (.json)',
};

const SCHEDULE_BOOK_LABEL = 'Libro de cronograma (.xlsx)';
/** Debajo del nombre de un libro de cronograma (spec pmo-cronograma, *El Tablero y los libros del cronograma*). */
const SCHEDULE_BOOK_NOTE = 'Libro de cronograma: no se muestra en el Tablero.';

const HEALTH_TONE = { Saludable: 'good', Atención: 'warn', Crítico: 'crit' } as const;
const TONE_GLYPH = { good: 'ok', warn: 'warn', crit: 'crit' } as const;

function Count({
  label,
  value,
  sub,
  warn = false,
}: {
  label: string;
  value: number;
  sub: string;
  warn?: boolean;
}) {
  const alert = warn && value > 0;
  return (
    <li className="kpi">
      <p className="kl">{label}</p>
      <div className={`kv num${alert ? ' warn' : ''}`}>
        {alert ? <span aria-hidden="true">!</span> : null}
        {value}
      </div>
      <p className="ks">{sub}</p>
    </li>
  );
}

function KeyChip({ projectKey, row }: { projectKey: string; row: ProjectRow | undefined }) {
  if (row === undefined) return <span className="pj">{projectKey}</span>;
  const tone = HEALTH_TONE[row.health];
  return (
    <span className={`pj ${tone}`}>
      <StateIcon glyph={TONE_GLYPH[tone]} size={10} />
      {projectKey}
    </span>
  );
}

/** «—» que un lector de pantalla dice como «Sin dato». */
const NoData = () => (
  <span className="dash" role="img" aria-label="Sin dato">
    —
  </span>
);

function FilesTable({ load, cutoff, headingId }: { load: LoadResult; cutoff: string; headingId: string }) {
  const superseded = supersededFiles(load);
  return (
    <div className="tablewrap free">
      <table className="data" aria-labelledby={headingId}>
        <thead>
          <tr>
            <th scope="col">Archivo</th>
            <th scope="col">Formato</th>
            <th scope="col">Autor</th>
            <th scope="col">Última actualización</th>
            <th scope="col" className="r">
              Proyectos
            </th>
            <th scope="col">Rango de ID</th>
          </tr>
        </thead>
        <tbody>
          {load.files.map((f) => {
            const stamp = stampOf(f.updatedAt);
            const days = stamp === null ? null : staleDays(stamp, cutoff);
            const keeper = superseded.get(f.file);
            const scheduleBook = f.kind === 'cronograma';
            return (
              <tr key={f.file}>
                <td>
                  <span className="nm">{safeFileName(f.file)}</span>
                  {scheduleBook ? <span className="sub1">{SCHEDULE_BOOK_NOTE}</span> : null}
                  {keeper === undefined ? null : (
                    <span className="sub1">
                      Mismo autor y mismos proyectos que «{keeper}»: se cuenta una vez, con la lectura más
                      reciente, y sin aviso.
                    </span>
                  )}
                </td>
                <td>
                  <span className="dtab-fmt">
                    {scheduleBook ? SCHEDULE_BOOK_LABEL : FORMAT_LABEL[f.format]}
                  </span>
                </td>
                <td>{f.author ?? <span className="soon">Sin autor</span>}</td>
                <td className="nowrap">
                  {stamp === null || days === null ? (
                    <span className="soon">Sin fecha</span>
                  ) : (
                    <>
                      {stamp.text}
                      {days > STALE_AFTER_DAYS ? (
                        <span className="warnline">
                          <StateIcon glyph="warn" size={10} />
                          Sin actualizar hace {days} días
                        </span>
                      ) : (
                        <span className="sub1">{daysAgo(days)}</span>
                      )}
                    </>
                  )}
                </td>
                <td className="r">{scheduleBook ? <NoData /> : f.projectCount}</td>
                <td className="nowrap mono">
                  {scheduleBook ? <NoData /> : f.idRange === null ? '—' : `${f.idRange[0]} – ${f.idRange[1]}`}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function DuplicateNotice({
  id,
  keys,
  projects,
  rows,
}: {
  id: string;
  keys: string[];
  projects: PortfolioProject[];
  rows: Map<string, ProjectRow>;
}) {
  const owners = keys.flatMap((key) => projects.filter((p) => p.key === key));
  return (
    <section className="notice" aria-label={`ID repetido ${id}`}>
      <Pill tone="warn">ID repetido</Pill>
      <div>
        <p>
          <b>{id}</b> aparece en {keys.length === 2 ? 'dos' : String(keys.length)} archivos de autores
          distintos. Se conservan con sufijo para no perder ninguno; si el autor no se puede determinar, se
          trata como distinto. Confirma con las personas cuál mantiene el ID.
        </p>
        <ul className="dtab-dupmap">
          {owners.map((p) => (
            <li key={p.key}>
              <KeyChip projectKey={p.key} row={rows.get(p.key)} />
              <span>
                {p.general.name} · {safeFileName(p.source.file)} ·{' '}
                {p.source.author ?? 'autor sin identificar'}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Panel({
  id,
  title,
  meta,
  children,
}: {
  id: string;
  title: string;
  meta?: string;
  children: ReactNode;
}) {
  return (
    <section className="panel" aria-labelledby={id}>
      <div className="panel-h">
        <h2 id={id}>{title}</h2>
        {meta === undefined ? null : <span className="meta">{meta}</span>}
      </div>
      {children}
    </section>
  );
}

export function DataTab({ load, summary, cutoff }: TabProps) {
  const uid = useId();
  const rows = new Map(summary.rows.map((r) => [r.key, r]));
  const duplicates = duplicateIds(load.projects);
  const closed = load.projects.filter((p) => p.general.status === 'Cerrado').length;
  const { quality, reading } = dataNotices(load);
  const qualityCount = quality.length + reading.length;
  const allClear = qualityCount === 0 && load.problems.length === 0;

  return (
    <>
      <ul className="dtab-counts" aria-label="Contadores de la lectura">
        <Count
          label="Archivos leídos"
          value={load.files.length}
          sub={`de ${String(load.files.length + load.problems.length)} archivos .xlsx y .json`}
        />
        <Count
          label="No se pudo leer"
          value={load.problems.length}
          warn
          sub={load.problems.length === 0 ? 'todos se leyeron' : 'el resto sigue funcionando'}
        />
        <Count label="Proyectos" value={load.projects.length} sub={plural(closed, 'cerrado', 'cerrados')} />
        <Count
          label="Avisos de calidad"
          value={qualityCount}
          warn
          sub={
            duplicates.length === 0
              ? 'de la lectura y de cada proyecto'
              : `incluye ${plural(duplicates.length, 'ID repetido', 'IDs repetidos')}`
          }
        />
      </ul>

      {duplicates.length === 0 ? null : (
        <div className="notices">
          {duplicates.map((d) => (
            <DuplicateNotice key={d.id} id={d.id} keys={d.keys} projects={load.projects} rows={rows} />
          ))}
        </div>
      )}

      <Panel
        id={`${uid}-files`}
        title="Archivos leídos"
        meta="solo lectura: el Tablero no modifica nada de la carpeta"
      >
        {load.files.length === 0 ? (
          <p className="mini-empty">No se leyó ningún archivo.</p>
        ) : (
          <FilesTable load={load} cutoff={cutoff} headingId={`${uid}-files`} />
        )}
      </Panel>

      {load.problems.length === 0 ? null : (
        <div className="sec">
          <Panel
            id={`${uid}-bad`}
            title="No se pudo leer"
            meta={plural(load.problems.length, 'archivo', 'archivos')}
          >
            <div className="tablewrap free">
              <table className="data" aria-labelledby={`${uid}-bad`}>
                <thead>
                  <tr>
                    <th scope="col">Archivo</th>
                    <th scope="col">Estado</th>
                    <th scope="col">Motivo</th>
                  </tr>
                </thead>
                <tbody>
                  {load.problems.map((p, i) => (
                    <tr key={`${p.file}-${String(i)}`} data-notice="">
                      <td>
                        <span className="nm">{safeFileName(p.file)}</span>
                      </td>
                      <td>
                        <Pill tone="neutral">No se pudo leer</Pill>
                      </td>
                      <td>{safeReason(p.reason)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}

      <div className="sec">
        <Panel id={`${uid}-quality`} title="Avisos de calidad" meta={plural(qualityCount, 'aviso', 'avisos')}>
          {qualityCount === 0 ? (
            <div className="dtab-ok" data-state="ok">
              <StateIcon glyph="ok" size={16} />
              {allClear ? (
                <div>
                  <b>Todo en orden</b>
                  <p>Sin archivos ilegibles ni avisos de calidad.</p>
                </div>
              ) : (
                <p>Sin avisos de calidad en los archivos leídos.</p>
              )}
            </div>
          ) : (
            <ul className="dtab-warnlist">
              {quality.map(({ text, projects }) => (
                <li key={`${projects.map((p) => p.key).join('|')}-${text}`} data-notice="">
                  <span className="wi">
                    <StateIcon glyph="warn" />
                    {projects.map((p) => p.key).join(', ')}
                  </span>
                  <span>
                    {text}
                    <small>{projects.map((p) => p.general.name).join(' · ')}</small>
                  </span>
                </li>
              ))}
              {reading.map((text, i) => (
                <li key={`read-${String(i)}`} data-notice="">
                  <span className="wi">
                    <StateIcon glyph="warn" />
                    Lectura
                  </span>
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
