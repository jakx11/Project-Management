import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { ExecutiveData } from '../modules/pmo/report/executive-data';
import { buildExecutiveReport } from './executive-report';

// D-1 (spec reportes-gerencia): el HTML del portafolio debe salir idéntico byte a byte al compartir su armazón.

const data: ExecutiveData = {
  cutoff: '2027-03-01',
  generatedLabel: '2027-03-01 09:30',
  projects: [
    {
      key: 'P-001',
      name: 'Proyecto <inventado> & "uno"',
      health: 'Atención',
      phase: 'Ejecución',
      progressPct: 40,
      executedPct: 30,
      approvedUsd: 1000,
      executedUsd: 300,
      highRisks: 1,
      nextPc: { n: 2, date: '2027-03-11', days: 10 },
      route: ['A', 'P', '', '', '', '', ''],
      matrix: [{ p: 4, i: 5, n: 1, z: 'Alto' }],
      plant: null,
    },
  ],
};

describe('HTML del portafolio', () => {
  it('no cambia sin querer (2.6.0: fechas dd/mm/aaaa, reportes-pantallas CR-03)', () => {
    const html = buildExecutiveReport(data);
    expect(createHash('sha256').update(html).digest('hex')).toBe(
      '13885cf134f77656c8557cd960afc5dac8af32a4626683e3e49b0fedc43c44d3',
    );
  });
});
