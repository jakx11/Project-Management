import { ANNEX_A_PARAMS } from '../domain/types';
import type { Project } from '../model';
import { projectOf } from '../schedule-import/test-plan';
import { emptySchedule } from '../schedule/types';
import { summarize } from '../transfer/summary';
import { allCriticalDone, contract, punch, withPunch } from '../transfer/test-fixtures';
import type { TransferData } from '../transfer/types';
import { newTransfer } from '../transfer/template';
import { computeProject, toCopyComputed } from './compute';

const TODAY = '2027-03-01';

/** Lista para el Acta Final: críticos cumplidos y el acta de transferencia de la única fase firmada. */
const readyTransfer = (): TransferData => {
  const t = allCriticalDone(newTransfer());
  return { ...t, phases: t.phases.map((f) => ({ ...f, transferActSigned: true })) };
};

const withTransfer = (over: Partial<Project> = {}): Project =>
  projectOf(emptySchedule(), { transfer: readyTransfer(), ...over });

describe('computeProject — transferencia y cierre (T419, CT-16, CT-21)', () => {
  it('sin transferencia, lo calculado trae `transfer: null` y no hay aviso de cierre', () => {
    const computed = computeProject(projectOf(), ANNEX_A_PARAMS, TODAY);
    expect(computed.transfer).toBeNull();
    expect(computed.finalReadyNotClosed).toBe(false);
  });

  it('con transferencia, `transfer` es el resumen de `summarize` con el presupuesto aprobado, el cronograma y hoy', () => {
    const project = withTransfer();
    project.general.approvedBudgetUsd = 100000;
    if (project.transfer === null) throw new Error('la prueba trae transferencia');
    project.transfer.indicators.actualCost = 105000;

    const computed = computeProject(project, ANNEX_A_PARAMS, TODAY);

    expect(computed.transfer).toEqual(
      summarize(project.transfer, {
        today: TODAY,
        approvedBudgetUsd: 100000,
        schedule: project.schedule,
      }),
    );
    expect(computed.transfer?.costVariationPct).toBe(5);
  });

  it('CT-16: cambiar el presupuesto del proyecto cambia la variación calculada sin tocar la transferencia', () => {
    const project = withTransfer();
    if (project.transfer === null) throw new Error('la prueba trae transferencia');
    project.transfer.indicators.actualCost = 105000;
    const stored = structuredClone(project.transfer);

    project.general.approvedBudgetUsd = 100000;
    const before = computeProject(project, ANNEX_A_PARAMS, TODAY).transfer?.costVariationPct;
    project.general.approvedBudgetUsd = 200000;
    const after = computeProject(project, ANNEX_A_PARAMS, TODAY).transfer?.costVariationPct;

    expect(before).toBe(5);
    expect(after).toBe(-47.5);
    expect(project.transfer).toEqual(stored);
  });

  it('CT-16: cambiar el gerente no toca la transferencia ni su resumen', () => {
    const project = withTransfer();
    const before = computeProject(project, ANNEX_A_PARAMS, TODAY).transfer;
    project.general.projectManager = 'Otra Persona';
    expect(computeProject(project, ANNEX_A_PARAMS, TODAY).transfer).toEqual(before);
  });

  it('CT-21: veredicto final «SÍ» y estado distinto de Cerrado ⇒ `finalReadyNotClosed`; el estado y el PC6 no cambian', () => {
    const base = projectOf(emptySchedule(), { transfer: null });
    base.general.status = 'Activo';
    const without = computeProject(base, ANNEX_A_PARAMS, TODAY);

    const t = readyTransfer();
    const ready = { ...base, general: { ...base.general }, transfer: t };
    const computed = computeProject(ready, ANNEX_A_PARAMS, TODAY);

    expect(computed.transfer?.verdictFinal.ok).toBe(true);
    expect(computed.finalReadyNotClosed).toBe(true);
    expect(ready.general.status).toBe('Activo');
    expect(computed.controlPoints).toEqual(without.controlPoints);
    expect(computed.health).toEqual(without.health);
    expect(computed.classification).toEqual(without.classification);
  });

  it('CT-21: con el proyecto Cerrado, o con el veredicto final en «NO todavía», no hay aviso', () => {
    const t = readyTransfer();
    const closed = projectOf(emptySchedule(), { transfer: t });
    closed.general.status = 'Cerrado';
    expect(computeProject(closed, ANNEX_A_PARAMS, TODAY).finalReadyNotClosed).toBe(false);

    const notYet = projectOf(emptySchedule(), { transfer: newTransfer() });
    notYet.general.status = 'Activo';
    const computed = computeProject(notYet, ANNEX_A_PARAMS, TODAY);
    expect(computed.transfer?.verdictFinal.ok).toBe(false);
    expect(computed.finalReadyNotClosed).toBe(false);
  });

  it('la salud, el nivel y el siguiente PC son los mismos con y sin transferencia', () => {
    const without = computeProject(projectOf(), ANNEX_A_PARAMS, TODAY);
    const withIt = computeProject(withTransfer(), ANNEX_A_PARAMS, TODAY);
    expect(withIt.health).toEqual(without.health);
    expect(withIt.classification).toEqual(without.classification);
    expect(withIt.controlPoints).toEqual(without.controlPoints);
    expect(withIt.nextControlPoint).toEqual(without.nextControlPoint);
  });
});

describe('toCopyComputed — la copia lleva un resumen informativo de la transferencia (T419)', () => {
  it('sin transferencia no agrega la clave `transfer` (la copia v2 queda igual byte a byte)', () => {
    const copy = toCopyComputed(computeProject(projectOf(), ANNEX_A_PARAMS, TODAY));
    expect('transfer' in copy).toBe(false);
  });

  it('con transferencia lleva `started`, avance, críticos pendientes, Altos, contratos y los dos veredictos', () => {
    const project = withTransfer();
    const computed = computeProject(project, ANNEX_A_PARAMS, TODAY);
    const summary = computed.transfer;
    if (summary === null) throw new Error('la prueba trae transferencia');

    expect(toCopyComputed(computed).transfer).toEqual({
      started: true,
      packagePct: summary.packagePct,
      criticalPending: summary.critical.pending,
      openHigh: summary.open.high,
      contractsDueSoon: summary.contracts.dueSoon,
      contractsExpired: summary.contracts.expired,
      verdictTransfer: summary.verdictTransfer.text,
      verdictFinal: summary.verdictFinal.text,
    });
  });

  it('los datos del proyecto no se copian dentro de la transferencia calculada', () => {
    const computed = computeProject(withTransfer(), ANNEX_A_PARAMS, TODAY);
    const keys = Object.keys(toCopyComputed(computed).transfer ?? {}).sort();
    expect(keys).toEqual(
      [
        'started',
        'packagePct',
        'criticalPending',
        'openHigh',
        'contractsDueSoon',
        'contractsExpired',
        'verdictTransfer',
        'verdictFinal',
      ].sort(),
    );
  });
});

describe('T419 — cifras distintas de cero en lo calculado y en la copia (revisión de pruebas)', () => {
  const loaded = (): Project => {
    const base = withPunch(
      newTransfer(),
      punch({ itemId: 'P-01', severity: 'Alta' }),
      punch({ itemId: 'P-02', severity: 'Alta' }),
      punch({ itemId: 'P-03', severity: 'Alta' }),
      punch({ itemId: 'P-04', severity: 'Media' }),
    );
    const transfer: TransferData = {
      ...base,
      contracts: [
        contract({ contractId: 'C-01', end: '2027-03-05' }),
        contract({ contractId: 'C-02', end: '2027-01-01' }),
        contract({ contractId: 'C-03', end: '2027-01-02' }),
      ],
    };
    return projectOf(emptySchedule(), { transfer });
  };

  it('`today` llega a `summarize`: contratos por vencer y vencidos dependen de la fecha de hoy', () => {
    const computed = computeProject(loaded(), ANNEX_A_PARAMS, TODAY);
    expect(computed.transfer?.contracts).toMatchObject({ total: 3, dueSoon: 1, expired: 2 });
  });

  it('la copia lleva cada contador en su propio campo (ninguno intercambiado ni en cero)', () => {
    const computed = computeProject(loaded(), ANNEX_A_PARAMS, TODAY);
    const copy = toCopyComputed(computed).transfer;
    expect(computed.transfer?.critical.pending).toBeGreaterThan(0);
    expect(copy).toMatchObject({
      criticalPending: computed.transfer?.critical.pending,
      openHigh: 3,
      contractsDueSoon: 1,
      contractsExpired: 2,
    });
  });

  it('CT-21: cualquier estado distinto de Cerrado (p. ej. En pausa) con veredicto final «SÍ» da el aviso', () => {
    const ready = withTransfer();
    ready.general.status = 'En pausa';
    expect(computeProject(ready, ANNEX_A_PARAMS, TODAY).finalReadyNotClosed).toBe(true);
  });

  it('CT-21: con el veredicto de Transferencia en «SÍ» pero el final en «NO todavía» (actas sin firmar) no hay aviso, y la copia no cruza los veredictos', () => {
    const t = allCriticalDone(newTransfer());
    const project = projectOf(emptySchedule(), { transfer: t });
    project.general.status = 'Activo';
    const computed = computeProject(project, ANNEX_A_PARAMS, TODAY);

    expect(computed.transfer?.verdictTransfer.ok).toBe(true);
    expect(computed.transfer?.verdictFinal.ok).toBe(false);
    expect(computed.finalReadyNotClosed).toBe(false);
    const copy = toCopyComputed(computed).transfer;
    expect(copy?.verdictTransfer).toBe(computed.transfer?.verdictTransfer.text);
    expect(copy?.verdictFinal).toBe(computed.transfer?.verdictFinal.text);
    expect(copy?.verdictTransfer).not.toBe(copy?.verdictFinal);
  });
});
