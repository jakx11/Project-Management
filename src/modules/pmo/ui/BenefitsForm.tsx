import type { Client, ProjectView } from '../../../renderer/api';
import { BENEFIT_TYPES, benefitProgress, isMonetaryBenefit, type BenefitType } from '../domain/benefits';
import { BENEFITS_HELP } from './benefits-help';
import { NumberField, SelectField, TextField } from '../../../renderer/ui/fields';
import { fmt1, parseNumber } from '../../../renderer/ui/format';
import { AddBar, Dash, EmptyList, Live, plural, RowLink } from './list-parts';
import { DraftNotice, EditorDialog, SavedNotice, useRowEditor } from './row-editor';
import {
  amountText,
  BENEFIT_LABELS,
  benefitToForm,
  blankBenefit,
  EMPTY_BENEFIT,
  formToBenefit,
} from './row-forms';
import { AddRowButton, RowActions } from '../../../renderer/ui/row-kit';

// Beneficios (boceto captura.html #beneficios; CA-15, CA-16). Avance = (real − línea base) ÷ (meta − línea base),
// entre 0 y 100; sin valor real queda vacío, no es 0 %. El editor lo muestra en vivo mientras se escribe.

const num = (s: string): number | null => {
  const n = parseNumber(s);
  return n === null || Number.isNaN(n) ? null : n;
};

export function BenefitsForm({
  client,
  view,
  onSaved,
}: {
  client: Client;
  view: ProjectView;
  onSaved: (view: ProjectView) => void;
}) {
  const editor = useRowEditor(
    client,
    view,
    {
      section: 'benefits',
      rows: view.benefits,
      empty: EMPTY_BENEFIT,
      blank: blankBenefit,
      toForm: benefitToForm,
      toRow: formToBenefit,
      labels: BENEFIT_LABELS,
      idOf: (f) => f.name,
    },
    onSaved,
  );
  const f = editor.fields;
  const set = (key: keyof typeof f & string) => ({
    value: f[key] ?? '',
    onChange: (value: string) => editor.setField(key, value),
    onBlur: editor.blur,
    error: editor.errors[key],
  });
  const monetary = (type: BenefitType | null) => type !== null && isMonetaryBenefit(type);
  const moneyCount = view.benefits.filter((b) => monetary(b.type)).length;

  const liveType = BENEFIT_TYPES.find((t) => t === f.type) ?? null;
  const liveProgress = benefitProgress(num(f.baseline), num(f.target), num(f.actual));

  return (
    <>
      <DraftNotice editor={editor} />
      <SavedNotice show={editor.saved} text="El beneficio se guardó y el proyecto se recalculó." />
      <section className="panel" aria-labelledby="h-ben">
        <div className="panel-h">
          <h2 id="h-ben">Beneficios</h2>
          <span className="meta">
            {plural(view.benefits.length, 'beneficio', 'beneficios')} · {moneyCount} en dinero · avance =
            (real − línea base) ÷ (meta − línea base)
          </span>
          {view.benefits.length === 0 ? null : (
            <AddRowButton label="Agregar beneficio" onClick={() => editor.openRow('new')} />
          )}
        </div>
        {view.benefits.length === 0 ? (
          <EmptyList
            text="Sin beneficios todavía. Un beneficio en dinero (ahorro, margen o pérdida evitada) hace que PC7 aplique también en un proyecto Simple."
            label="Agregar beneficio"
            onAdd={() => editor.openRow('new')}
          />
        ) : (
          <>
            <div className="tablewrap">
              <table className="data stackable">
                <thead>
                  <tr>
                    <th>Beneficio</th>
                    <th>KPI</th>
                    <th className="r">Línea base</th>
                    <th className="r">Meta</th>
                    <th className="r">Real</th>
                    <th className="r">Avance</th>
                    <th className="r">Medición</th>
                    <th>
                      <span className="vh">Acciones</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {view.benefits.map((b, i) => {
                    const progress = benefitProgress(b.baseline, b.target, b.actual);
                    return (
                      <tr key={i}>
                        <td className="cut">
                          <RowLink onClick={() => editor.openRow(i)}>{b.name}</RowLink>
                          <small>
                            {b.type ?? 'Sin tipo'}
                            {monetary(b.type) ? ' · en dinero' : ''}
                          </small>
                        </td>
                        <td className="l2" data-label="KPI">
                          {b.kpi}
                        </td>
                        <td className="r l2" data-label="Línea base">
                          {b.baseline === null ? <Dash /> : amountText(b.baseline)}
                        </td>
                        <td className="r l2" data-label="Meta">
                          {b.target === null ? <Dash /> : amountText(b.target)}
                        </td>
                        <td className="r l2" data-label="Real">
                          {b.actual === null ? <Dash /> : amountText(b.actual)}
                        </td>
                        <td className="r" style={{ width: 120 }}>
                          {progress === null ? (
                            <Dash />
                          ) : (
                            <>
                              {fmt1(progress)} %
                              <div className="bar2" aria-hidden="true">
                                <i style={{ width: `${String(progress)}%` }} />
                              </div>
                            </>
                          )}
                        </td>
                        <td className="r l2" data-label="Medición">
                          {b.measurementDate}
                        </td>
                        <td className="r">
                          <RowActions what={`beneficio ${b.name}`} onEdit={() => editor.openRow(i)} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <AddBar
              message="Sin valor real, el avance queda vacío; no es 0 %."
              label="Agregar beneficio"
              onAdd={() => editor.openRow('new')}
            />
          </>
        )}
      </section>
      {editor.open ? (
        <EditorDialog
          editor={editor}
          title={editor.isNew ? 'Agregar beneficio' : 'Editar beneficio'}
          sub={editor.isNew ? null : f.name}
          saveLabel="Guardar beneficio"
        >
          <div className="form">
            <TextField
              id="b-name"
              tip={BENEFITS_HELP.name}
              label="Beneficio"
              required
              wide
              {...set('name')}
            />
            <SelectField
              id="b-type"
              tip={BENEFITS_HELP.type}
              label="Tipo de beneficio"
              options={BENEFIT_TYPES}
              empty="Sin tipo"
              {...set('type')}
            />
            <TextField id="b-kpi" tip={BENEFITS_HELP.kpi} label="KPI" {...set('kpi')} />
            <NumberField
              id="b-base"
              negative
              tip={BENEFITS_HELP.baseline}
              label="Línea base"
              unit=""
              {...set('baseline')}
            />
            <NumberField
              id="b-meta"
              negative
              tip={BENEFITS_HELP.target}
              label="Meta"
              unit=""
              {...set('target')}
            />
            <NumberField
              id="b-real"
              negative
              tip={BENEFITS_HELP.actual}
              label="Valor real medido"
              unit=""
              {...set('actual')}
            />
            <TextField
              id="b-date"
              tip={BENEFITS_HELP.measurementDate}
              label="Fecha de medición"
              type="date"
              {...set('measurementDate')}
            />
            <TextField id="b-estado" tip={BENEFITS_HELP.status} label="Estado" {...set('status')} />
            <Live>
              {liveProgress === null ? (
                <>
                  <strong>Sin avance:</strong> falta la línea base, la meta o el valor real, o la meta es
                  igual a la línea base. Queda vacío; no es 0 %.
                </>
              ) : (
                <>
                  <strong>Avance: {fmt1(liveProgress)} %</strong> de la línea base a la meta.
                </>
              )}
              {liveType !== null && isMonetaryBenefit(liveType)
                ? ' Beneficio en dinero: hace que PC7 aplique también en un proyecto Simple.'
                : ''}
            </Live>
          </div>
        </EditorDialog>
      ) : null}
    </>
  );
}
