import type { ReactNode } from 'react';
import { PHASES } from '../domain/types';
import type { ScheduleMode } from '../model';
import { NumberField, SelectField, TextAreaField, TextField } from '../../../renderer/ui/fields';
import { STATUSES, type GeneralField } from './general-form';

// Los campos de «Datos generales», agrupados como en el boceto (Proyecto, Personas, Fechas y presupuesto,
// Seguimiento). Los comparten la pantalla de Datos generales y la hoja «Nuevo proyecto» (CA-04): es el mismo
// formulario. Cada quien decide cómo se guarda cada campo (`field`) y qué va junto a las fechas (`afterBudget`).

export interface GeneralFieldProps {
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  error: string | undefined;
}

export function GeneralFields({
  field,
  scheduleMode,
  afterBudget,
}: {
  field: (name: GeneralField) => GeneralFieldProps;
  /** En modo `sin` cronograma, las fechas reales son campos del proyecto; en `con`, salen del cronograma. */
  scheduleMode: ScheduleMode;
  afterBudget?: ReactNode;
}) {
  return (
    <>
      <p className="grp-h">Proyecto</p>
      <div className="form">
        <TextField id="d-nombre" label="Nombre del proyecto" required {...field('name')} />
        <TextField id="d-tipo" label="Tipo de proyecto" {...field('projectType')} />
        <SelectField id="d-fase" label="Fase actual" options={PHASES} empty="Sin fase" {...field('phase')} />
        <SelectField
          id="d-estado"
          label="Estado"
          options={STATUSES}
          empty="Sin estado"
          {...field('status')}
        />
        <TextField id="d-ubic" label="Ubicación" {...field('location')} />
      </div>

      <p className="grp-h mt">Personas</p>
      <div className="form">
        <TextField id="d-dueno" kind="name" label="Dueño del negocio" {...field('businessOwner')} />
        <TextField id="d-patro" kind="name" label="Patrocinador" {...field('sponsor')} />
        <TextField id="d-gp" kind="name" label="Gerente de proyecto" {...field('projectManager')} />
        <TextField id="d-socio" kind="name" label="Socio de negocio de TI" {...field('itBusinessPartner')} />
      </div>

      <p className="grp-h mt">Fechas y presupuesto</p>
      <div className="form">
        <TextField id="d-ini" label="Inicio planificado del proyecto" type="date" {...field('startDate')} />
        <TextField id="d-fin" label="Fin planificado del proyecto" type="date" {...field('plannedEndDate')} />
        {scheduleMode === 'sin' ? (
          <>
            <TextField id="d-ini-real" label="Inicio real" type="date" {...field('actualStartDate')} />
            <TextField id="d-fin-real" label="Fin real" type="date" {...field('actualEndDate')} />
          </>
        ) : null}
        <NumberField
          id="d-apr"
          label="Presupuesto aprobado"
          unit="USD"
          hint="Define el puntaje de Presupuesto de la clasificación."
          {...field('approvedBudgetUsd')}
        />
        <NumberField id="d-eje" label="Presupuesto ejecutado" unit="USD" {...field('executedBudgetUsd')} />
        {afterBudget}
      </div>

      <p className="grp-h mt">Seguimiento</p>
      <div className="form">
        <TextField id="d-dec" label="Decisión pendiente" wide {...field('pendingDecision')} />
        <TextAreaField id="d-com" label="Comentario de estado" wide {...field('statusComment')} />
      </div>
    </>
  );
}
