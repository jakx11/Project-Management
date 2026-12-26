import { RequiredNote } from '../../../../renderer/ui/fields';
import { useState } from 'react';
import { Dialog } from '../../../../renderer/ui/Dialog';
import { TEXTS } from '../../transfer/texts';
import type { Group } from '../../transfer/types';

// «Grupos del paquete» (boceto 15 y 42; D13): renombrar, agregar y quitar. Trabaja sobre una copia; «Aplicar a los
// grupos» entrega la lista final. Un grupo con puntos no se quita: un aviso dice qué hacer (CT-28).

export interface GroupDraft {
  /** `null` = grupo nuevo (aún sin ID). */
  groupId: string | null;
  name: string;
  key: string;
}

export interface GroupsResult {
  renamed: { groupId: string; name: string }[];
  removed: string[];
  added: string[];
}

const plural = (n: number): string => `${String(n)} ${n === 1 ? 'punto' : 'puntos'}`;

/** El aviso de t194/t195 con el nombre y el número de puntos reales. */
export function blockedText(name: string, n: number): string {
  return n === 1
    ? `«${name}» tiene 1 punto. Mueva ese punto a otro grupo o quítelo, y luego quite el grupo.`
    : `«${name}» tiene ${String(n)} puntos. Mueva esos puntos a otro grupo o quítelos, y luego quite el grupo.`;
}

export function GroupsDialog({
  groups,
  pointCount,
  onApply,
  onClose,
}: {
  groups: Group[];
  /** Puntos de cada grupo (por `groupId`). */
  pointCount: (groupId: string) => number;
  /** Valida y aplica; devuelve los errores por `groupId` (o `new:nombre`); vacío = se aplicó y el padre cierra. */
  onApply: (result: GroupsResult) => Record<string, string>;
  onClose: () => void;
}) {
  const [rows, setRows] = useState<GroupDraft[]>(() =>
    groups.map((g) => ({ groupId: g.groupId, name: g.name, key: g.groupId })),
  );
  const [fresh, setFresh] = useState('');
  const [counter, setCounter] = useState(0);
  const [blocked, setBlocked] = useState<{ name: string; n: number } | null>(null);
  const [empty, setEmpty] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  const remove = (row: GroupDraft) => {
    const n = row.groupId === null ? 0 : pointCount(row.groupId);
    if (n > 0) {
      setBlocked({ name: row.name, n });
      return;
    }
    setRows((r) => r.filter((x) => x.key !== row.key));
  };
  const add = () => {
    if (fresh.trim() === '') return;
    setRows((r) => [...r, { groupId: null, name: fresh.trim(), key: `new-${String(counter)}` }]);
    setCounter((c) => c + 1);
    setFresh('');
  };
  const submit = () => {
    // Lo escrito en «Grupo nuevo» sin pulsar «Agregar grupo» también cuenta: no se pierde en silencio.
    const all: GroupDraft[] =
      fresh.trim() === ''
        ? rows
        : [...rows, { groupId: null, name: fresh.trim(), key: `new-${String(counter)}` }];
    const bad: Record<string, string> = {};
    const seen = new Set<string>();
    for (const r of all) {
      const name = r.name.trim().toLowerCase();
      if (name === '') bad[r.key] = 'Escriba un nombre para el grupo.';
      else if (seen.has(name)) bad[r.key] = 'Ya existe un grupo con ese nombre.';
      seen.add(name);
    }
    setEmpty(bad);
    if (Object.keys(bad).length > 0) {
      if (all.length > rows.length) {
        // el grupo nuevo pasa a la lista para que el error salga junto a su campo
        setRows(all);
        setCounter((c) => c + 1);
        setFresh('');
      }
      return;
    }
    const kept = new Set(all.flatMap((r) => (r.groupId === null ? [] : [r.groupId])));
    setErrors(
      onApply({
        renamed: all.flatMap((r) =>
          r.groupId !== null && groups.find((g) => g.groupId === r.groupId)?.name !== r.name
            ? [{ groupId: r.groupId, name: r.name.trim() }]
            : [],
        ),
        removed: groups.filter((g) => !kept.has(g.groupId)).map((g) => g.groupId),
        added: all.flatMap((r) => (r.groupId === null ? [r.name.trim()] : [])),
      }),
    );
  };

  if (blocked !== null) {
    return (
      <Dialog
        key="blocked"
        title={TEXTS.t194}
        describedBy="g-blocked"
        onClose={() => setBlocked(null)}
        foot={
          <button className="btn primary" type="button" onClick={() => setBlocked(null)}>
            {TEXTS.t196}
          </button>
        }
      >
        <p className="sub" id="g-blocked">
          {blockedText(blocked.name, blocked.n)}
        </p>
      </Dialog>
    );
  }

  return (
    <Dialog
      key="groups"
      title={TEXTS.t075}
      className="tc-dlg"
      onClose={onClose}
      foot={
        <>
          <button className="btn" type="button" onClick={onClose}>
            Cerrar
          </button>
          <button className="btn primary" type="button" onClick={submit}>
            {TEXTS.t091}
          </button>
        </>
      }
    >
      <p className="sub">{TEXTS.t088}</p>
      <RequiredNote />
      <p className="label-l req">Nombre del grupo</p>
      <ul className="tc-glist">
        {rows.map((r, i) => {
          const error = empty[r.key] || errors[r.groupId ?? `new:${r.name.trim()}`];
          return (
            <li key={r.key}>
              <div>
                <label className="sr" htmlFor={`g-${r.key}`}>{`Nombre del grupo ${String(i + 1)}`}</label>
                <input
                  className="input"
                  id={`g-${r.key}`}
                  value={r.name}
                  aria-invalid={error ? true : undefined}
                  aria-required
                  aria-describedby={error ? `e-g-${r.key}` : undefined}
                  autoComplete="off"
                  onChange={(e) => {
                    const name = e.target.value;
                    setRows((all) => all.map((x) => (x.key === r.key ? { ...x, name } : x)));
                    setEmpty((m) => ({ ...m, [r.key]: '' }));
                    setErrors({});
                  }}
                />
                {error ? (
                  <span className="err" id={`e-g-${r.key}`}>
                    {error}
                  </span>
                ) : null}
              </div>
              <span className="cnt">{plural(r.groupId === null ? 0 : pointCount(r.groupId))}</span>
              <button className="btn small danger" type="button" onClick={() => remove(r)}>
                {TEXTS.t089}
              </button>
            </li>
          );
        })}
        <li className="tc-gnew">
          <div>
            <label className="sr" htmlFor="g-new">
              Nombre del grupo nuevo
            </label>
            <input
              className="input"
              id="g-new"
              placeholder="Grupo nuevo"
              value={fresh}
              autoComplete="off"
              onChange={(e) => setFresh(e.target.value)}
            />
          </div>
          <span className="cnt">0 puntos</span>
          <button className="btn small" type="button" onClick={add}>
            {TEXTS.t090}
          </button>
        </li>
      </ul>
    </Dialog>
  );
}
