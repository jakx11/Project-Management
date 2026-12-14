import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { must } from './test-fixtures';
import { newTransfer } from './template';

// T404 · CT-01. La prueba lee la página del modelo (§3.1 y §3.2) y compara fila por fila.

const MODEL_PAGE = resolve(__dirname, '../../../../02-DOCS/wiki/pmo/modelo-transferencia-cierre.md');
const page = readFileSync(MODEL_PAGE, 'utf8');

function tableRows(heading: string): string[][] {
  const start = page.indexOf(heading);
  const lines = page.slice(start).split('\n').slice(1);
  const rows: string[][] = [];
  let inTable = false;
  for (const line of lines) {
    if (line.startsWith('|')) {
      inTable = true;
      const cells = line
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim());
      if (/^[-\s]+$/.test(cells[0] ?? '') || cells[0] === 'ID') continue;
      rows.push(cells);
    } else if (inTable) break;
  }
  return rows;
}

const strip = (s: string) => s.replace(/^`|`$/g, '');

describe('newTransfer · CT-01', () => {
  const t = newTransfer();

  it('trae 44 puntos (28 críticos), 7 grupos, 10 contratos, 6 firmas y 1 fase', () => {
    expect(t.schemaVersion).toBe(1);
    expect(t.points).toHaveLength(44);
    expect(t.points.filter((p) => p.critical)).toHaveLength(28);
    expect(t.groups).toHaveLength(7);
    expect(t.contracts).toHaveLength(10);
    expect(t.signatures).toHaveLength(6);
    expect(t.phases).toHaveLength(1);
    expect(t.phases[0]).toMatchObject({ name: 'Proyecto completo', status: 'Por entregar' });
    expect(t.punchList).toHaveLength(0);
    expect(t.lessons).toHaveLength(0);
  });

  it('todos los puntos pendientes; la marca del Acta Final solo en T-36', () => {
    expect(t.points.every((p) => p.status === 'pendiente')).toBe(true);
    expect(t.points.filter((p) => p.isFinalActPoint).map((p) => p.pointId)).toEqual(['T-36']);
  });

  it('3 servicios con monitoreo, todos con monitoreo «No»', () => {
    const services = t.contracts.filter((c) => c.type === 'Servicio con monitoreo');
    expect(services).toHaveLength(3);
    expect(services.every((c) => c.monitored === 'No')).toBe(true);
    expect(
      t.contracts.filter((c) => c.type !== 'Servicio con monitoreo').every((c) => c.monitored === null),
    ).toBe(true);
  });

  it('indicadores y modalidad vacíos; contadores al siguiente ID', () => {
    expect(t.delivery.modality).toBeNull();
    expect(t.indicators).toEqual({
      availabilityPct: null,
      cyberIncidents: null,
      scheduleCompliancePct: null,
      budgetCompliancePct: null,
      actualCost: null,
    });
    expect(t.counters).toEqual({ point: 45, punch: 1, contract: 11, phase: 2, group: 8 });
    expect(t.phases[0]?.phaseId).toBe('F-01');
    expect(t.groups.map((g) => g.groupId)).toEqual(['G-01', 'G-02', 'G-03', 'G-04', 'G-05', 'G-06', 'G-07']);
  });

  it('las 6 firmas son las del modelo §3.3, sin firmar', () => {
    expect(t.signatures.map((s) => s.role)).toEqual([
      'Gerente de proyecto (Entrega)',
      'Líder de Ciberseguridad (Entrega)',
      'Dueño del servicio, Operaciones (Recibe)',
      'Responsable de soporte y mantenimiento (Recibe)',
      'Sponsor Ejecutivo (Visto bueno)',
      'PMO / Comité Directivo (Cierre)',
    ]);
    expect(t.signatures.every((s) => !s.signed && s.name === null && s.date === null)).toBe(true);
  });

  it('devuelve una copia nueva cada vez', () => {
    const a = newTransfer();
    must(a.points[0]).status = 'cumplido';
    expect(newTransfer().points[0]?.status).toBe('pendiente');
  });

  it('los 44 puntos son iguales a la tabla de la página del modelo (§3.1)', () => {
    const rows = tableRows('### 3.1 Los 44 puntos');
    expect(rows).toHaveLength(44);
    const groupName = (id: string) => t.groups.find((g) => g.groupId === id)?.name;
    rows.forEach((r, i) => {
      const p = must(t.points[i]);
      expect(p.pointId).toBe(r[0]);
      expect(groupName(p.groupId)).toBe(r[1]);
      expect(p.text).toBe(r[2]);
      expect(p.critical).toBe(r[3] === 'Sí');
      expect(p.owner).toBe(r[4]);
      expect(p.suggestedFolder).toBe(strip(r[5] ?? ''));
    });
  });

  it('los 10 contratos son iguales a la tabla de la página del modelo (§3.2)', () => {
    const rows = tableRows('### 3.2 Los 10 contratos y servicios');
    expect(rows).toHaveLength(10);
    rows.forEach((r, i) => {
      const c = must(t.contracts[i]);
      expect(c.contractId).toBe(r[0]);
      expect(c.type).toBe(r[1]);
      expect(c.item).toBe(r[2]);
      expect(c.serviceClass).toBe(r[3] === '—' ? null : r[3]);
      expect(c.monitored).toBe(r[4] === '—' ? null : r[4]);
    });
  });
});
