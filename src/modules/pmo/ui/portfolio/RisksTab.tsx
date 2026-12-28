import { useMemo, useState } from 'react';
import type { RiskLevel } from '../../domain/risk';
import { riskMatrix } from '../../portfolio/aggregate';
import type { RiskStatusFilter } from '../../portfolio/aggregate-types';
import { LEVELS, itemKeys, type CellRef } from './RisksTabModel';
import { RiskDetail } from './RisksTabDetail';
import { RiskMatrixPanel } from './RisksTabMatrix';
import { RiskTable } from './RisksTabTable';
import type { RiskView, TabProps } from './tab-types';
import './RisksTab.css';

/**
 * Pestaña Riesgos (T121, boceto aprobado 2026-12-06; AC5, AC10): filtros de estado y nivel, matriz 5×5, detalle del
 * riesgo elegido y tabla del RAID. La matriz y las filas salen de `riskMatrix` (agregado puro); aquí solo vive la
 * selección. Los filtros del Tablero (archivo, gerente…, corte, «Incluir cerrados») ya vienen en las props.
 */
const STATUSES: { value: RiskStatusFilter; label: string }[] = [
  { value: 'vigentes', label: 'Vigentes' },
  { value: 'cerrados', label: 'Cerrados' },
  { value: 'todos', label: 'Todos' },
];

export function RisksTab(props: TabProps) {
  const { summary, projects, cutoff, filters, includeClosed, openProject } = props;
  // Los controla la pantalla (el reporte los necesita); sola, la pestaña se basta.
  const [local, setLocal] = useState<RiskView>({ status: 'vigentes', level: null });
  const { status, level } = props.riskView ?? local;
  const setView = props.onRiskView ?? setLocal;
  const setStatus = (next: RiskStatusFilter) => {
    setView({ status: next, level });
  };
  const setLevel = (next: RiskLevel | null) => {
    setView({ status, level: next });
  };
  const [cell, setCell] = useState<CellRef | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const counts = useMemo(() => {
    const base = { cutoff, filters, includeClosed };
    const total = (s: RiskStatusFilter) => riskMatrix(projects, { ...base, status: s }).total;
    return { vigentes: total('vigentes'), cerrados: total('cerrados'), todos: total('todos') };
  }, [projects, cutoff, filters, includeClosed]);
  const matrix = useMemo(
    () => riskMatrix(projects, { cutoff, filters, includeClosed, status, level }),
    [projects, cutoff, filters, includeClosed, status, level],
  );
  const keyOf = useMemo(() => itemKeys(matrix.items), [matrix]);
  const rowOf = useMemo(() => new Map(summary.rows.map((r) => [r.key, r])), [summary.rows]);

  if (counts.todos === 0) {
    return (
      <section className="panel" aria-labelledby="rtab-h-rl">
        <div className="panel-h">
          <h2 id="rtab-h-rl">Riesgos y otros elementos del RAID</h2>
        </div>
        <div className="empty">
          <p>No hay riesgos ni otros elementos del RAID en los proyectos visibles.</p>
        </div>
      </section>
    );
  }

  const shown =
    cell === null
      ? matrix.items
      : (matrix.cells.find((c) => c.probability === cell.probability && c.impact === cell.impact)?.items ??
        []);
  const selected = shown.find((item) => keyOf.get(item) === selectedKey) ?? shown[0] ?? null;
  const selectedItemKey = selected === null ? null : (keyOf.get(selected) ?? null);

  return (
    <>
      <div className="rtab-filters">
        <div className="rtab-seg" role="group" aria-label="Estado del riesgo">
          <span className="lab">Estado</span>
          {STATUSES.map((s) => (
            <button
              key={s.value}
              type="button"
              className="chip"
              aria-pressed={status === s.value}
              onClick={() => {
                setStatus(s.value);
              }}
            >
              {s.label} <span className="n">{counts[s.value]}</span>
            </button>
          ))}
        </div>
        <div className="rtab-seg" role="group" aria-label="Nivel del riesgo">
          <span className="lab">Nivel</span>
          {[null, ...LEVELS].map((l) => (
            <button
              key={l ?? 'todos'}
              type="button"
              className="chip"
              aria-pressed={level === l}
              onClick={() => {
                setLevel(l);
              }}
            >
              {l ?? 'Todos'}
            </button>
          ))}
        </div>
      </div>
      <div className="grid2 rtab-top">
        <RiskMatrixPanel
          matrix={matrix}
          selected={cell}
          onSelect={(c) => {
            setCell(
              cell !== null && cell.probability === c.probability && cell.impact === c.impact
                ? null
                : { probability: c.probability, impact: c.impact },
            );
          }}
          onClear={() => {
            setCell(null);
          }}
        />
        <RiskDetail
          item={selected}
          row={selected === null ? undefined : rowOf.get(selected.projectKey)}
          openProject={openProject}
        />
      </div>
      <RiskTable
        items={shown}
        keyOf={keyOf}
        rowOf={rowOf}
        selectedKey={selectedItemKey}
        cellLabel={cell === null ? null : `Celda P${String(cell.probability)} × I${String(cell.impact)}`}
        onSelect={setSelectedKey}
        openProject={openProject}
      />
    </>
  );
}
