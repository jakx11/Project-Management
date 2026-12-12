import { useId, type ReactNode } from 'react';
import type { LoadResult } from '../../portfolio/model';
import { UnreadableFilesTable } from './UnreadableFilesTable';

// Estados de la pantalla (boceto T114, decisión 11): sin carpeta, carpeta sin proyectos, carpeta no disponible y
// cargando. Los textos no llevan rutas ni errores crudos: el motivo técnico nunca llega aquí.

const FOLDER = (
  <svg
    width="28"
    height="28"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.3"
    aria-hidden="true"
  >
    <path d="M2 4.5h4l1.5 1.5H14v6.5H2z" />
  </svg>
);

const CLOUD = (
  <svg
    width="28"
    height="28"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.3"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="M4.5 12.5a3 3 0 0 1-.3-6 4 4 0 0 1 7.6 1 2.5 2.5 0 0 1-.3 5z" />
    <path d="M8 7.2v2.6M8 11.3v.1" />
  </svg>
);

function Card({
  tone,
  glyph,
  title,
  alert,
  children,
}: {
  tone?: 'error';
  glyph: ReactNode;
  title: string;
  alert?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={tone === 'error' ? 'state errst' : 'state'}>
      <div className="box" role={alert === true ? 'alert' : 'region'} aria-labelledby="state-title">
        <div className="glyph">{glyph}</div>
        <h2 id="state-title">{title}</h2>
        {children}
      </div>
    </div>
  );
}

interface Actions {
  onChoose: () => void;
  onRefresh: () => void;
  /** Motivo en español de que no se pudo elegir la carpeta. */
  chooseError: string | null;
}

const ChooseError = ({ message }: { message: string | null }) =>
  message === null ? null : (
    <p className="note" role="alert">
      {message}
    </p>
  );

export function NoFolderState({ onChoose, chooseError }: Pick<Actions, 'onChoose' | 'chooseError'>) {
  return (
    <Card glyph={FOLDER} title="Elige la carpeta del equipo">
      <p>
        El Tablero junta los libros de todo el equipo, y necesita saber dónde están. Es la misma carpeta
        sincronizada con OneDrive donde cada persona deja su libro PULSE.
      </p>
      <p>Se elige una sola vez. El Tablero solo lee: no cambia nada de lo que hay en la carpeta.</p>
      <ChooseError message={chooseError} />
      <div className="btns">
        <button className="btn primary" type="button" onClick={onChoose}>
          Elegir carpeta
        </button>
      </div>
    </Card>
  );
}

export function EmptyState({
  onChoose,
  onRefresh,
  chooseError,
  fileCount,
  problems,
}: Actions & { fileCount: number; problems: LoadResult['problems'] }) {
  const problemCount = problems.length;
  const unreadId = useId();
  return (
    <Card glyph={FOLDER} title="La carpeta del equipo todavía no tiene proyectos">
      <p>Cuando haya libros PULSE en la carpeta, aparecen aquí solos. Para cargar un proyecto:</p>
      <ol className="steps2">
        <li>
          <span>
            Abre el proyecto en <b>Mis proyectos</b> y elige <b>Publicar</b> o <b>Exportar a Excel</b>.
          </span>
        </li>
        <li>
          <span>
            Si ya tienes un libro PULSE, guárdalo como <b>.xlsx</b> dentro de la carpeta del equipo (no .xlsm
            ni .xls).
          </span>
        </li>
        <li>
          <span>
            Vuelve aquí y elige <b>Actualizar</b>. También se actualiza solo cada 3 minutos.
          </span>
        </li>
      </ol>
      <p className="note">
        {problemCount === 0
          ? `Se leyeron ${String(fileCount)} archivos .xlsx o .json en la carpeta.`
          : `${problemCount === 1 ? 'Un archivo de la carpeta no se pudo leer' : `${String(problemCount)} archivos de la carpeta no se pudieron leer`}, y no hay proyectos en el resto.`}
      </p>
      {problemCount === 0 ? null : (
        <section className="unread" aria-labelledby={unreadId}>
          <h3 id={unreadId}>No se pudo leer</h3>
          <UnreadableFilesTable problems={problems} headingId={unreadId} />
        </section>
      )}
      <ChooseError message={chooseError} />
      <div className="btns">
        <button className="btn primary" type="button" onClick={onRefresh}>
          Actualizar
        </button>
        <button className="btn" type="button" onClick={onChoose}>
          Cambiar carpeta
        </button>
      </div>
    </Card>
  );
}

export function UnavailableState({ onChoose, onRefresh, chooseError }: Actions) {
  return (
    <Card tone="error" alert glyph={CLOUD} title="No pudimos abrir la carpeta del equipo">
      <p>
        Puede ser que OneDrive todavía no haya terminado de sincronizar, que no haya conexión o que la carpeta
        se haya movido.
      </p>
      <ol className="steps2">
        <li>
          <span>
            Revisa que <b>OneDrive</b> esté abierto y sin errores.
          </span>
        </li>
        <li>
          <span>Confirma que la carpeta del equipo se ve en el Explorador de archivos.</span>
        </li>
        <li>
          <span>Vuelve a intentarlo, o elige la carpeta de nuevo.</span>
        </li>
      </ol>
      <p className="note">No se perdió nada: lo que hay en la carpeta y en «Mis proyectos» sigue igual.</p>
      <ChooseError message={chooseError} />
      <div className="btns">
        <button className="btn primary" type="button" onClick={onRefresh}>
          Reintentar
        </button>
        <button className="btn" type="button" onClick={onChoose}>
          Elegir otra carpeta
        </button>
      </div>
    </Card>
  );
}

/** Esqueleto con la forma final: seis indicadores y una tabla (boceto 11). */
export function LoadingState() {
  return (
    <div className="portfolio" aria-busy="true">
      <div className="loading-msg" role="status">
        <span className="spin" aria-hidden="true" />
        Leyendo la carpeta del equipo… esto suele tardar unos segundos.
      </div>
      <ul className="kpis sk-kpis" aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => (
          <li className="sk-kpi" key={i}>
            <span className="sk" style={{ width: '60%' }} />
            <span className="sk" style={{ width: '40%', height: 28 }} />
            <span className="sk" style={{ width: '80%' }} />
          </li>
        ))}
      </ul>
      <section className="panel sec" aria-hidden="true">
        <div className="panel-h">
          <span className="sk" style={{ width: 200, height: 18 }} />
        </div>
        {Array.from({ length: 7 }, (_, i) => (
          <div className="skrow" key={i}>
            <span className="sk" />
            <span className="sk" style={{ width: '85%' }} />
            <span className="sk" style={{ width: '60%' }} />
            <span className="sk" style={{ width: '70%' }} />
            <span className="sk" style={{ width: '50%' }} />
            <span className="sk" style={{ width: '75%' }} />
          </div>
        ))}
      </section>
    </div>
  );
}
