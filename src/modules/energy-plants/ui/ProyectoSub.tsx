import { NumberField, SelectField, TextField, RequiredNote } from '../../../renderer/ui/fields';
import { Tip } from '../../../renderer/ui/Tip';
import { CATALOG } from '../domain/catalog';
import type { PlantInfo } from '../domain/types';
import type { SubProps } from './Levantamiento';
import type { GeneralKey } from './plant-state';
import { esNumber, orNull, parseEsNumber } from './text';

// «Proyecto» (CA-05): los campos de la hoja. Nombre, ubicación, inicio, gerente y sponsor son los datos generales del
// proyecto (un solo dato, CA-24); el resto vive en el documento de la planta.

type TextInfo = 'pid' | 'plantName' | 'opsRep' | 'epcRep' | 'version';

export function ProyectoSub({ editor }: SubProps) {
  const { doc, errors, flush } = editor;
  const info = doc.info;
  const setInfo = (patch: Partial<PlantInfo>) =>
    editor.edit((d) => ({ ...d, info: { ...d.info, ...patch } }));

  const general = (key: GeneralKey) => ({
    value: editor.general(key),
    onChange: (value: string) => editor.setGeneral(key, value),
    onBlur: flush,
    error: errors[key],
  });
  const own = (key: TextInfo) => ({
    value: info[key] ?? '',
    onChange: (value: string) => setInfo({ [key]: orNull(value) }),
    onBlur: flush,
    error: errors[`info.${key}`],
  });

  const capacity = info.capacityMw as number | string | null;
  const partial = info.modality?.startsWith('Parcial') === true;

  return (
    <>
      <RequiredNote />
      <p className="grp-h">Proyecto y planta</p>
      <div className="form">
        <TextField
          id="p-nombre"
          label="Nombre del proyecto"
          required
          tip="El nombre con el que la planta aparece en «Mis proyectos» y en el Tablero."
          {...general('gName')}
        />
        <TextField
          id="p-pid"
          label="Proyecto / PID"
          tip="Código interno del proyecto (PID)."
          {...own('pid')}
        />
        <TextField id="p-planta" label="Planta" tip="Nombre de la planta." {...own('plantName')} />
        <NumberField
          id="p-cap"
          label="Capacidad (MW)"
          unit="MW"
          tip="Solo números, con coma decimal."
          value={typeof capacity === 'number' ? esNumber(capacity) : (capacity ?? '')}
          onChange={(value) => {
            const n = parseEsNumber(value);
            // Mientras se escribe («31,» o «31,0») se conserva el texto; al guardar se lee como número.
            const settled = n === null || (!Number.isNaN(n) && esNumber(n) === value);
            setInfo({ capacityMw: settled ? n : (value as unknown as number) });
          }}
          onBlur={flush}
          error={errors['info.capacityMw']}
        />
        <fieldset className="field wide plant-checks">
          <legend className="label-l">Tipo de proyecto</legend>
          <div className="plant-row">
            {CATALOG.tipos.map((type) => (
              <label key={type}>
                <input
                  type="checkbox"
                  checked={info.types.includes(type)}
                  onChange={(e) =>
                    setInfo({
                      types: CATALOG.tipos.filter((t) =>
                        t === type ? e.target.checked : info.types.includes(t),
                      ),
                    })
                  }
                  onBlur={flush}
                />{' '}
                {type}
              </label>
            ))}
          </div>
          <span className="hint">Marque todos los que apliquen si la planta es una combinación.</span>
        </fieldset>
        <SelectField
          id="p-mod"
          label="Modalidad de entrega"
          tip="Cómo se entrega la planta a Operaciones."
          options={CATALOG.modalidades}
          empty="Sin definir"
          value={info.modality ?? ''}
          onChange={(value) =>
            setInfo({ modality: orNull(value), ...(value.startsWith('Parcial') ? {} : { sections: null }) })
          }
          onBlur={flush}
          error={errors['info.modality']}
        />
        {partial ? (
          <TextField
            id="p-sec"
            label="N.º de secciones (si la entrega es parcial)"
            tip="Cuántas secciones se entregan. Solo números enteros."
            value={info.sections === null ? '' : String(info.sections)}
            onChange={(value) => {
              const digits = value.replace(/\D/g, '').slice(0, 6);
              setInfo({ sections: digits === '' ? null : Number(digits) });
            }}
            onBlur={flush}
            error={errors['info.sections']}
          />
        ) : null}
        <TextField
          id="p-ubic"
          label="Ubicación (país, departamento, municipio)"
          tip="También responde la pregunta A2 del cuestionario."
          {...general('gLocation')}
        />
        <TextField
          id="p-ini"
          label="Inicio planificado del proyecto"
          type="date"
          {...general('gStartDate')}
        />
        <TextField
          id="p-ver"
          label="Versión y fecha"
          tip="Versión de la hoja y su fecha."
          {...own('version')}
        />
      </div>

      <p className="grp-h mt">
        Personas <Tip label="Qué va en: Personas" text="Solo nombres de personas." />
      </p>
      <div className="form">
        <TextField
          id="p-gp"
          kind="name"
          label="Gerente de Proyecto de Tecnología"
          tip="Es el gerente del proyecto en toda la app."
          {...general('gProjectManager')}
        />
        <TextField
          id="p-sponsor"
          kind="name"
          label="Sponsor Ejecutivo"
          tip="Es el patrocinador del proyecto en toda la app."
          {...general('gSponsor')}
        />
        <TextField id="p-ops" kind="name" label="Representante de Operaciones" {...own('opsRep')} />
        <TextField id="p-epc" kind="name" label="Representante EPC" {...own('epcRep')} />
      </div>
    </>
  );
}
