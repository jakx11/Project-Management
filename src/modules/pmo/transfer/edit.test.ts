import { describe, expect, it } from 'vitest';
import {
  addContract,
  addGroup,
  addPoint,
  closePunchItem,
  nextId,
  removeGroup,
  removePhase,
  removePoint,
  renameGroup,
  renumberPoints,
  setModality,
  setMonitoring,
} from './edit';
import { newTransfer } from './template';
import { contract, must, punch } from './test-fixtures';
import type { TransferData } from './types';

// T408 · CT-13, CT-14, CT-15, CT-28. Reloj fijo: «hoy» llega como dato.

describe('edición pura', () => {
  it('CT-13: cerrar un pendiente sin fecha de cierre, con hoy 2027-03-01 ⇒ 2027-03-01', () => {
    const t: TransferData = { ...newTransfer(), punchList: [punch({ itemId: 'P-01' })] };
    const out = closePunchItem(t, 'P-01', '2027-03-01');
    expect(out.punchList[0]).toMatchObject({ status: 'Cerrado', closeDate: '2027-03-01' });
    expect(t.punchList[0]?.status).toBe('Abierto');
  });

  it('CT-13: una fecha de cierre ya capturada se respeta', () => {
    const t: TransferData = {
      ...newTransfer(),
      punchList: [punch({ itemId: 'P-01', closeDate: '2027-02-01' })],
    };
    expect(closePunchItem(t, 'P-01', '2027-03-01').punchList[0]?.closeDate).toBe('2027-02-01');
  });

  it('CT-14: marcar «Sí» sin fecha de alta copia la fecha de entrega', () => {
    const t: TransferData = {
      ...newTransfer(),
      contracts: [
        contract({
          contractId: 'C-01',
          type: 'Servicio con monitoreo',
          deliveryDate: '2027-02-10',
          monitored: 'No',
        }),
      ],
    };
    const out = setMonitoring(t, 'C-01', 'Sí');
    expect(out.contracts[0]).toMatchObject({ monitored: 'Sí', monitoringDate: '2027-02-10' });
  });

  it('CT-14: con fecha de alta propia no la pisa; «No» no copia nada', () => {
    const t: TransferData = {
      ...newTransfer(),
      contracts: [
        contract({ contractId: 'C-01', deliveryDate: '2027-02-10', monitoringDate: '2027-02-20' }),
        contract({ contractId: 'C-02', deliveryDate: '2027-02-10' }),
      ],
    };
    expect(setMonitoring(t, 'C-01', 'Sí').contracts[0]?.monitoringDate).toBe('2027-02-20');
    expect(setMonitoring(t, 'C-02', 'No').contracts[1]?.monitoringDate).toBeNull();
  });

  it('CR-11: al quitar T-04 el antiguo T-05 pasa a T-04, sin huecos', () => {
    const before = newTransfer();
    const after = removePoint(before, 'T-04');
    expect(after.points.map((p) => p.pointId)).toEqual(
      Array.from({ length: 43 }, (_, i) => `T-${String(i + 1).padStart(2, '0')}`),
    );
    expect(after.points[3]?.text).toBe(before.points[4]?.text);
    expect(after.counters.point).toBe(44);
  });

  it('CR-11: un punto nuevo queda con el número de su posición en la lista', () => {
    const added = addPoint(newTransfer(), 'G-01');
    const t = renumberPoints({
      ...added.t,
      points: added.t.points.map((p) => (p.pointId === added.pointId ? { ...p, text: 'Nuevo' } : p)),
    });
    const inFirst = t.points.filter((p) => p.groupId === 'G-01');
    expect(inFirst.at(-1)).toMatchObject({
      text: 'Nuevo',
      pointId: `T-${String(inFirst.length).padStart(2, '0')}`,
    });
    expect(t.points.map((p) => Number(p.pointId.slice(2)))).toEqual(t.points.map((_, i) => i + 1));
  });

  it('CR-11: el orden de los grupos manda, y un documento con huecos se ordena', () => {
    const base = newTransfer();
    const [a, b, ...rest] = base.groups;
    const swapped = renumberPoints({ ...base, groups: [b, a, ...rest] as typeof base.groups });
    expect(swapped.points[0]).toMatchObject({ pointId: 'T-01', groupId: 'G-02' });
    expect(renumberPoints(base)).toBe(base);
  });

  it('un punto nuevo nace pendiente, no crítico y en su grupo', () => {
    const { t, pointId } = addPoint(newTransfer(), 'G-02');
    expect(t.points.at(-1)).toMatchObject({ pointId, groupId: 'G-02', status: 'pendiente', critical: false });
    expect(t.points.at(-1)?.isFinalActPoint).toBe(false);
    expect(t.counters.point).toBe(46);
  });

  it('CT-28: quitar una fase con 2 pendientes los deja sin fase y los cuenta', () => {
    const base = newTransfer();
    const t: TransferData = {
      ...base,
      points: base.points.map((p, i) => (i === 0 ? { ...p, phaseId: 'F-01' } : p)),
      punchList: [punch({ itemId: 'P-01', phaseId: 'F-01' }), punch({ itemId: 'P-02', phaseId: 'F-01' })],
    };
    const { t: out, orphaned } = removePhase(t, 'F-01');
    expect(orphaned).toEqual({ points: 1, punch: 2 });
    expect(out.phases).toHaveLength(0);
    expect(out.punchList.every((i) => i.phaseId === null)).toBe(true);
    expect(out.points[0]?.phaseId).toBeNull();
  });

  it('CT-28: quitar un grupo con puntos no se permite; vacío sí', () => {
    expect(removeGroup(newTransfer(), 'G-01')).toEqual({ error: 'GroupHasPoints' });
    const added = addGroup(newTransfer(), 'Extra');
    const empty = removeGroup(added, 'G-08');
    expect('error' in empty).toBe(false);
    expect((empty as TransferData).groups).toHaveLength(7);
  });

  it('agregar y renombrar grupos con IDs que no se reutilizan', () => {
    let t = addGroup(newTransfer(), 'Extra');
    expect(t.groups.at(-1)).toEqual({ groupId: 'G-08', name: 'Extra' });
    t = renameGroup(t, 'G-08', 'Otro');
    expect(t.groups.at(-1)?.name).toBe('Otro');
    t = removeGroup(t, 'G-08') as TransferData;
    expect(addGroup(t, 'Nuevo').groups.at(-1)?.groupId).toBe('G-09');
  });

  it('Definitiva deja solo «Proyecto completo»; Parcial no toca las fases', () => {
    const base = newTransfer();
    const two: TransferData = {
      ...base,
      phases: [must(base.phases[0]), { ...must(base.phases[0]), phaseId: 'F-02', name: 'Módulo 2' }],
      points: base.points.map((p, i) => (i === 0 ? { ...p, phaseId: 'F-02' } : p)),
    };
    expect(setModality(two, 'Parcial').phases).toHaveLength(2);
    const def = setModality(two, 'Definitiva');
    expect(def.delivery.modality).toBe('Definitiva');
    expect(def.phases.map((f) => f.name)).toEqual(['Proyecto completo']);
    expect(def.points[0]?.phaseId).toBeNull();
  });

  it('Definitiva sin fases crea «Proyecto completo»', () => {
    const t = setModality({ ...newTransfer(), phases: [] }, 'Definitiva');
    expect(t.phases.map((f) => f.name)).toEqual(['Proyecto completo']);
  });

  it('un contrato nuevo «Servicio con monitoreo» empieza con monitoreo «No»', () => {
    const t = addContract(newTransfer(), 'Servicio con monitoreo');
    expect(t.contracts.at(-1)).toMatchObject({ contractId: 'C-11', monitored: 'No' });
    expect(addContract(newTransfer(), 'Otro').contracts.at(-1)?.monitored).toBeNull();
  });

  it('nextId avanza el contador por tipo sin tocar el original', () => {
    const t = newTransfer();
    const { id, t: next } = nextId(t, 'punch');
    expect(id).toBe('P-01');
    expect(next.counters.punch).toBe(2);
    expect(t.counters.punch).toBe(1);
  });

  it('las operaciones sobre un ID inexistente devuelven el documento igual', () => {
    const t = newTransfer();
    expect(closePunchItem(t, 'P-99', '2027-03-01')).toEqual(t);
    expect(setMonitoring(t, 'C-99', 'Sí')).toEqual(t);
    expect(renameGroup(t, 'G-99', 'X')).toEqual(t);
  });

  it('Definitiva sin fase «Proyecto completo» crea una limpia: no hereda la firma de otra fase', () => {
    const base = newTransfer();
    const signed: TransferData = {
      ...base,
      phases: [
        { ...must(base.phases[0]), phaseId: 'F-01', name: 'Módulo A', transferActSigned: true },
        { ...must(base.phases[0]), phaseId: 'F-02', name: 'Módulo B' },
      ],
    };
    const def = setModality(signed, 'Definitiva');
    expect(def.phases).toHaveLength(1);
    expect(def.phases[0]).toMatchObject({ name: 'Proyecto completo', transferActSigned: false });
  });

  it('setMonitoring solo aplica a «Servicio con monitoreo»', () => {
    const t: TransferData = {
      ...newTransfer(),
      contracts: [
        contract({ contractId: 'C-01', type: 'Licencias de software', deliveryDate: '2027-02-10' }),
      ],
    };
    expect(setMonitoring(t, 'C-01', 'Sí')).toEqual(t);
  });
});
