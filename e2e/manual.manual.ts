import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { userInfo } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, type Page } from 'playwright-core';
import { afterAll, expect, it } from 'vitest';
import { sampleProject } from '../src/modules/pmo/portfolio/test-fixtures';
import { scadaProject } from '../src/modules/pmo/ui/test-fixtures';
import {
  closeGracefully,
  go,
  launch,
  pulse,
  queueWorkbook,
  Sandbox,
  savePreview,
  waitForFirstScreen,
} from './harness';

// El manual de usuario (spec cambios-2-4, CR-14 a CR-16): los textos viven aquí y las imágenes salen de la app que se
// entrega, con datos inventados. Ninguna captura incluye la barra lateral (lleva el usuario de Windows).

const OUT = process.env.PULSE_MANUAL_DIR ?? path.resolve(import.meta.dirname, '../out/manual');
const VERSION =
  process.env.PULSE_MANUAL_VERSION ??
  (
    JSON.parse(readFileSync(path.resolve(import.meta.dirname, '../package.json'), 'utf8')) as {
      version: string;
    }
  ).version;

const sandbox = new Sandbox();
afterAll(() => sandbox.cleanup());

const ID = 'P-014';

interface Chapter {
  title: string;
  blocks: string[];
}
const chapters: Chapter[] = [];
let shots = 0;

const chapter = (title: string) => {
  chapters.push({ title, blocks: [] });
};
const add = (html: string) => {
  chapters.at(-1)?.blocks.push(html);
};
const text = (paragraph: string) => add(`<p>${paragraph}</p>`);
const steps = (...items: string[]) => add(`<ol>${items.map((i) => `<li>${i}</li>`).join('')}</ol>`);

/** Borra de la pantalla el usuario de Windows y las rutas temporales antes de fotografiar. */
async function clean(page: Page): Promise<void> {
  const user = userInfo().username;
  await page.evaluate((name) => {
    const swap = (value: string) =>
      value
        .replace(/[A-Za-z]:\\[^\n«»]*?pulse-e2e-equipo-[^\\\n«»]*/g, 'C:\\Users\\usted\\OneDrive\\Equipo PMO')
        .split(name)
        .join('usted');
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      const next = swap(node.textContent ?? '');
      if (next !== node.textContent) node.textContent = next;
    }
    for (const input of document.querySelectorAll('input')) {
      if (input.type === 'text') input.value = swap(input.value);
    }
    for (const el of document.querySelectorAll('[title]'))
      el.setAttribute('title', swap(el.getAttribute('title') ?? ''));
  }, user);
  const seen = await page.locator('main').innerText();
  expect(seen.toLowerCase()).not.toContain(user.toLowerCase());
}

/** Fotografía la parte de trabajo de la ventana (o el diálogo abierto), nunca la barra lateral. */
async function shot(page: Page, caption: string, selector?: string): Promise<void> {
  await clean(page);
  const dialog = page.getByRole('dialog');
  let image: Buffer;
  if (selector !== undefined) {
    const target = page.locator(selector).first();
    await target.scrollIntoViewIfNeeded();
    image = await target.screenshot({ type: 'jpeg', quality: 82 });
  } else if ((await dialog.count()) > 0) {
    image = await dialog.first().screenshot({ type: 'jpeg', quality: 82 });
  } else {
    const box = await page.locator('main.canvas').boundingBox();
    if (box === null) throw new Error('Sin pantalla');
    image = await page.screenshot({
      type: 'jpeg',
      quality: 82,
      clip: { x: box.x, y: 0, width: box.width, height: 800 },
    });
  }
  figure(image, caption);
}

const figure = (image: Buffer, caption: string) => {
  shots += 1;
  add(
    `<figure><img src="data:image/jpeg;base64,${image.toString('base64')}" alt="${caption}"><figcaption>Figura ${String(shots)}. ${caption}</figcaption></figure>`,
  );
};

/**
 * La copia que publicaría un colega: parte de la publicada por la app, con autor y nombre inventados, en su propia
 * subcarpeta de la carpeta del equipo. Devuelve el archivo, para poder quitarlo después.
 */
function colleagueCopy(team: string, folder: string, id: string, name: string): string {
  const copy = JSON.parse(readFileSync(path.join(team, 'pmo-proyecto', `${ID}.json`), 'utf8')) as {
    meta: { author: string; projectId: string };
    data: { general: { name: string; projectManager: string } };
  };
  copy.meta.author = 'colega.ejemplo';
  copy.meta.projectId = id;
  copy.data.general.name = name;
  copy.data.general.projectManager = 'Colega de Ejemplo';
  const dir = path.join(team, folder, 'pmo-proyecto');
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${id}.json`);
  writeFileSync(file, JSON.stringify(copy), 'utf8');
  return file;
}

/** El reporte HTML tal como lo ve quien lo recibe: abierto en el navegador. */
async function browserShot(file: string, caption: string): Promise<void> {
  const browser = await chromium.launch({ channel: 'msedge' });
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 700 } });
    await page.goto(pathToFileURL(file).href);
    figure(await page.screenshot({ type: 'jpeg', quality: 82 }), caption);
  } finally {
    await browser.close();
  }
}

/** El reporte ejecutivo abierto en el navegador: la vista general, la ficha de un proyecto y el tema oscuro. */
async function executiveShots(file: string): Promise<void> {
  const browser = await chromium.launch({ channel: 'msedge' });
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 900 }, colorScheme: 'light' });
    await page.goto(pathToFileURL(file).href);
    await page.waitForTimeout(1200);
    figure(
      await page.screenshot({ type: 'jpeg', quality: 82 }),
      'El reporte ejecutivo: vista de todo el portafolio',
    );
    await page.locator('#picker summary').click();
    await page.locator('#opts label input').first().check();
    await page.locator('#picker summary').click();
    await page.waitForTimeout(1200);
    figure(await page.screenshot({ type: 'jpeg', quality: 82 }), 'Con un solo proyecto aparece su ficha');
    await page.locator('#all').click();
    await page.locator('#theme').click();
    await page.waitForTimeout(1200);
    figure(await page.screenshot({ type: 'jpeg', quality: 82 }), 'El mismo reporte en tema oscuro');
  } finally {
    await browser.close();
  }
}

const top = (page: Page) => page.evaluate(() => window.scrollTo(0, 0));

/** Sube el encabezado fuera de la imagen para que se vea lo que se explica. */
const at = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 12));

async function visit(page: Page, hash: string): Promise<void> {
  await go(page, hash);
  await page.locator('main.canvas h1').first().waitFor({ state: 'visible' });
  await top(page);
}

const must = (what: string, result: unknown) => {
  expect(result, what).toMatchObject({ ok: true });
};

/** El proyecto de ejemplo, con nombres claramente inventados, pruebas, beneficios y cronograma. */
async function seed(page: Page): Promise<void> {
  const base = scadaProject();
  const general = {
    ...base.general,
    name: 'Modernización del SCADA (ejemplo)',
    businessOwner: 'Operaciones',
    itBusinessPartner: 'Socia de Ejemplo',
    projectManager: 'Gerente de Ejemplo',
    sponsor: 'Patrocinio de Ejemplo',
    location: 'Planta de Ejemplo',
    projectType: 'Aplicaciones',
  };
  must('crear', await pulse(page, 'projects.create', ID, general));
  const raid = base.raid.map((r) => ({ ...r, owner: 'Gerente de Ejemplo' }));
  for (const [section, rows] of [
    ['classification', base.classification],
    ['controlPoints', base.controlPoints],
    ['raid', raid],
  ] as const) {
    must(section, await pulse(page, 'projects.update', ID, section, rows));
  }
  const task = (
    id: string,
    activity: string,
    start: string,
    end: string,
    progressPct: number,
    milestone = false,
  ) => ({
    id,
    phase: 2,
    front: null,
    activity,
    owner: 'PMO',
    isMilestone: milestone,
    dependsOn: null,
    durationDays: null,
    plannedStart: start,
    plannedEnd: end,
    actualStart: null,
    actualEnd: null,
    baselineStart: start,
    baselineEnd: end,
    progressPct,
    notes: null,
    acceptanceCriteria: milestone ? 'Acta firmada' : null,
  });
  const sample = sampleProject('P-000');
  must('pruebas', await pulse(page, 'projects.update', ID, 'tests', sample.tests));
  must('beneficios', await pulse(page, 'projects.update', ID, 'benefits', sample.benefits));
  must(
    'cronograma',
    await pulse(page, 'projects.update', ID, 'schedule', {
      cutoffDate: null,
      baseline: { version: '1', date: '2026-09-01' },
      keyDates: [],
      tasks: [
        task('1', 'Ingeniería básica', '2026-09-07', '2026-10-09', 100),
        { ...task('2', 'Compra de equipos', '2026-10-12', '2026-12-31', 60), baselineEnd: '2026-12-11' },
        task('3', 'Pruebas en fábrica', '2027-01-11', '2027-01-15', 0, true),
        task('4', 'Montaje en sitio', '2027-01-18', '2027-02-12', 0),
        task('5', 'Puesta en servicio', '2027-02-26', '2027-02-26', 0, true),
      ],
    }),
  );
}

it('arma el manual de usuario', async () => {
  mkdirSync(OUT, { recursive: true });
  const team = sandbox.make('equipo');
  const out = sandbox.make('salida');
  const session = await launch({ userData: sandbox.make('perfil'), teamFolder: team });
  const { page, app } = session;
  const saveTo = async (file: string) => {
    await app.evaluate(
      ({ dialog }, chosen) => {
        dialog.showSaveDialog = (() =>
          Promise.resolve({ canceled: false, filePath: chosen })) as typeof dialog.showSaveDialog;
      },
      path.join(out, file),
    );
  };
  try {
    await page.setViewportSize({ width: 1280, height: 800 });

    chapter('La carpeta del equipo');
    text(
      'La primera vez, la app pide la carpeta del equipo: una carpeta de su computadora que OneDrive mantiene igual a la de SharePoint. Ahí publica una copia de solo lectura de cada proyecto y de ahí lee el Tablero.',
    );
    await shot(page, 'Primera vez: elegir la carpeta del equipo');
    steps(
      'Pulse <b>Elegir carpeta</b> y seleccione la carpeta sincronizada.',
      'Si el equipo ordena las copias por persona, elija además su subcarpeta.',
    );
    must('carpeta', await pulse(page, 'setup.chooseTeamFolder'));
    await page.reload();
    await waitForFirstScreen(page);

    chapter('Crear un proyecto');
    await visit(page, '#/');
    await page.getByRole('button', { name: 'Nuevo proyecto' }).first().click();
    steps(
      'En <b>Mis proyectos</b>, pulse <b>Nuevo proyecto</b>.',
      'Revise el ID propuesto y escriba el nombre. Los campos con <b>*</b> son obligatorios; con el nombre es suficiente para empezar.',
      'Pulse <b>Crear proyecto</b>.',
    );
    await shot(page, 'Diálogo «Nuevo proyecto»');
    await page.keyboard.press('Escape');
    await seed(page);
    await page.reload();
    await waitForFirstScreen(page);
    await visit(page, '#/');
    await shot(page, 'Mis proyectos, ordenados por ID');
    await visit(page, `#/p/${ID}`);
    text(
      'En el <b>Resumen</b>, la salud es la cifra más grande: se dice con una forma y su nombre (rombo = Crítico, triángulo = Atención, círculo = Saludable), nunca solo con color. A su lado van las otras lecturas del proyecto. Bajo la tabla de Puntos de Control, una línea de pulso muestra hasta dónde llegó el proyecto: gris los puntos aprobados, con el color de la salud el tramo actual y punteado lo que falta. Si su sistema pide reducir el movimiento, la línea queda quieta.',
    );
    await shot(page, 'Resumen de un proyecto: salud, lecturas y línea de pulso');

    chapter('Crear una planta nueva');
    await visit(page, '#/');
    await page.getByRole('button', { name: 'Nuevo proyecto' }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('switch').click();
    await dialog.getByLabel('Nombre', { exact: false }).first().fill('Parque Solar de Ejemplo');
    text(
      'En «Nuevo proyecto», active <b>¿Es proyecto de Plantas Nuevas?</b> (queda en Sí). La planta nace con el Levantamiento en blanco y el cronograma del protocolo.',
    );
    await shot(page, 'Nuevo proyecto de Plantas Nuevas');
    const plantId = await dialog.getByLabel('ID', { exact: false }).first().inputValue();
    await dialog.getByRole('button', { name: 'Crear proyecto' }).click();
    await dialog.waitFor({ state: 'detached' });
    await visit(page, `#/p/${plantId}/levantamiento`);
    await at(page, 'main .tabs');
    await shot(page, 'Levantamiento de la planta: 12 pasos y sus compuertas');

    chapter('Clasificar el proyecto');
    text(
      'En <b>Clasificación</b> califique los factores. La app calcula el puntaje y el nivel (Simple, Estándar o Estratégico). Pulse <b>Guardar</b> al terminar.',
    );
    await visit(page, `#/p/${ID}/clasificacion`);
    await at(page, 'main .tabs');
    await shot(page, 'Clasificación y nivel calculado');

    chapter('Puntos de Control');
    text('Registre la fecha planificada, la real, la decisión y la conformidad de cada Punto de Control.');
    await visit(page, `#/p/${ID}/pc`);
    await at(page, 'main .tabs');
    await shot(page, 'Puntos de Control');

    chapter('Cronograma');
    steps(
      'Agregue tareas y subtareas con los botones de abajo de la tabla.',
      'Marque como hito las tareas que lo son.',
      'Cambie de vista con <b>Tabla</b>, <b>Resumen</b>, <b>Fechas clave</b> y <b>Gantt</b>.',
      'Pulse <b>Guardar cronograma</b>.',
    );
    await visit(page, `#/p/${ID}/cronograma`);
    await at(page, 'main .tabs');
    await shot(page, 'Cronograma en Tabla');
    const view = (name: string) =>
      page.getByRole('group', { name: 'Vista del cronograma' }).getByRole('button', { name }).click();
    await view('Gantt');
    await at(page, '.schedule-tab .cr-ctx ~ .panel, .schedule-tab .cr-ctx ~ div .panel');
    await shot(page, 'Cronograma en Gantt');
    text(
      'La vista <b>Resumen</b> muestra lo mismo que abre el reporte: el semáforo y su frase, las cifras, la curva S y el avance por fase y por responsable. Debajo quedan las próximas fechas, las tareas por estado y los hitos próximos. Si tiene cambios sin guardar, avisa: el reporte usa lo guardado.',
    );
    await view('Resumen');
    await at(page, '.schedule-tab .cr-light');
    await shot(page, 'Resumen del cronograma: semáforo, cifras y curva S');
    await at(page, '.schedule-tab .cr-two');
    await shot(page, 'Resumen del cronograma: avance por fase y por responsable');

    chapter('Reporte del cronograma');
    text(
      'Para presentar el avance: una frase de estado con semáforo, las cifras, la curva S contra la línea base, el Gantt por fase o paso, los hitos y lo que pide atención.',
    );
    steps(
      'En <b>Cronograma</b>, pulse <b>Generar…</b>.',
      'Si quiere, escriba un <b>comentario para el comité</b>: sale en el reporte y no se guarda.',
      'Elija <b>Reporte HTML</b>, <b>Reporte PDF</b> (con vista previa) o <b>Archivo Excel</b>.',
    );
    await visit(page, `#/p/${ID}/cronograma`);
    await page.getByRole('button', { name: 'Generar…' }).click();
    await page.getByLabel(/Comentario para el comité/).fill('Se pide aprobar la ampliación de dos semanas.');
    await shot(page, 'Generar el reporte del cronograma');
    await saveTo('cronograma.html');
    await page.getByRole('button', { name: 'Reporte HTML' }).click();
    await page.getByText('Reporte HTML guardado.').waitFor({ state: 'visible', timeout: 30_000 });
    await browserShot(path.join(out, 'cronograma.html'), 'El reporte del cronograma abierto en el navegador');

    chapter('Hitos');
    text('Con cronograma, los hitos son de solo lectura: salen de las tareas marcadas como hito.');
    await visit(page, `#/p/${ID}/hitos`);
    await at(page, 'main .tabs');
    await shot(page, 'Hitos del proyecto');

    chapter('RAID');
    text(
      'Registre riesgos, supuestos, problemas y dependencias, con probabilidad, impacto y responsable. Agregue filas con el botón de arriba o de abajo de la lista; el lápiz edita y la papelera elimina.',
    );
    await visit(page, `#/p/${ID}/raid`);
    await at(page, 'main .tabs');
    await shot(page, 'Registro RAID');

    chapter('Pruebas y beneficios');
    text(
      'En <b>Pruebas</b> anote cada caso con su fecha programada y de ejecución. En <b>Beneficios</b>, la métrica, la meta y el valor obtenido.',
    );
    await visit(page, `#/p/${ID}/pruebas`);
    await at(page, 'main .tabs');
    await page
      .getByRole('button', { name: /^Agregar/ })
      .first()
      .click();
    await shot(page, 'Nueva prueba con sus dos fechas');
    if ((await page.getByRole('dialog').count()) > 0) await page.keyboard.press('Escape');
    await visit(page, `#/p/${ID}/beneficios`);
    await at(page, 'main .tabs');
    await shot(page, 'Beneficios');

    chapter('Tablero');
    text(
      'El <b>Tablero</b> lee las copias publicadas de todo el equipo. Filtre por archivo, gerente, tipo, nivel o salud, y elija la fecha de corte. Arriba, la salud del portafolio es la cifra protagonista y van sus otras cinco lecturas; en la tabla, <b>Diferencia</b> dice cuántos puntos se ha ejecutado de más (o de menos) frente al avance, y <b>Recorrido</b> muestra los siete Puntos de Control.',
    );
    await visit(page, '#/portafolio');
    await page.getByRole('tablist', { name: 'Secciones del Tablero' }).waitFor({ state: 'visible' });
    for (const [tab, caption] of [
      [/^Portafolio/, 'Portafolio: indicadores y tabla de proyectos'],
      [/^Proyecto/, 'La ficha de un proyecto en el Tablero'],
      [/^Riesgos/, 'Riesgos de todo el equipo'],
      [/^Hitos y beneficios/, 'Hitos y beneficios'],
      [/^Plantas/, 'Comparación de plantas nuevas'],
    ] as const) {
      await page.getByRole('tab', { name: tab }).click();
      await at(page, 'main [role="tablist"]');
      await shot(page, caption);
    }

    chapter('Trabajo en equipo: varias personas');
    text(
      'PULSE PMO no necesita un servidor. Cada persona trabaja en su propia app, con sus datos en su computadora, y el equipo se ve a través de la <b>carpeta del equipo</b> que OneDrive sincroniza.',
    );
    add(
      '<ul><li><b>Cada proyecto tiene un dueño:</b> quien lo creó en su app. Solo esa persona lo edita.</li>' +
        '<li><b>Al guardar, la app publica</b> una copia de solo lectura en la carpeta del equipo. Usted no tiene que enviar nada.</li>' +
        '<li><b>Los demás lo ven en el Tablero</b>: el portafolio, los riesgos, los hitos, las plantas y la ficha, sin poder cambiarlo.</li>' +
        '<li>Dos personas nunca escriben en el mismo proyecto, así que un guardado no pisa el de otra persona.</li></ul>',
    );
    await visit(page, '#/');
    await shot(page, 'En «Mis proyectos» se ve cuándo se publicó cada uno');
    text(
      'Si la carpeta no está disponible (sin OneDrive, por ejemplo), puede seguir trabajando: el proyecto queda <b>Pendiente de publicar</b> y la app reintenta cada minuto y al volver a la ventana.',
    );

    colleagueCopy(team, 'colega', 'P-020', 'Red de planta (ejemplo de un colega)');
    await visit(page, '#/portafolio');
    await page.getByRole('button', { name: 'Actualizar' }).click();
    await page.getByRole('tab', { name: /^Portafolio/ }).click();
    await page.getByText('Red de planta (ejemplo de un colega)').first().waitFor({ state: 'visible' });
    steps(
      'Abra el <b>Tablero</b>: reúne sus proyectos y los publicados por los demás.',
      'El Tablero relee la carpeta cada 3 minutos; pulse <b>Actualizar</b> para hacerlo al momento. Lo que otra persona guardó aparece cuando OneDrive termina de sincronizar.',
      'En la pestaña <b>Proyecto</b> vea la ficha de cualquier proyecto, en solo lectura.',
    );
    await at(page, 'main [role="tablist"]');
    await shot(page, 'El Tablero reúne lo suyo y lo de un colega');
    await page.getByRole('tab', { name: /^Proyecto/ }).click();
    const picker = page.getByRole('combobox', { name: /Proyecto/ }).last();
    const theirs = await picker.locator('option', { hasText: 'P-020' }).getAttribute('value');
    await picker.selectOption(theirs ?? '');
    await at(page, 'main [role="tablist"]');
    await shot(page, 'Ficha de solo lectura de un proyecto del equipo');

    const clash = colleagueCopy(team, 'colega', ID, 'Otro proyecto con el mismo ID (ejemplo)');
    await page.getByRole('button', { name: 'Actualizar' }).click();
    await page.getByRole('tab', { name: /^Datos/ }).click();
    await page.getByText('ID repetido').first().waitFor({ state: 'visible' });
    text(
      'La app propone IDs que nadie usa en la carpeta. Si aun así dos personas publican el mismo, el Tablero conserva ambos y avisa en la pestaña <b>Datos</b>, y «Mis proyectos» le ofrece darle al suyo un ID nuevo.',
    );
    await page
      .getByText('ID repetido')
      .first()
      .evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await shot(page, 'Aviso de ID repetido entre dos personas');
    rmSync(clash);

    text(
      '<b>Parámetros del equipo:</b> los pesos y rangos de la clasificación viven en la carpeta y son los mismos para todos. Al cambiarlos, cambian para el equipo.',
    );
    await visit(page, '#/parametros');
    await shot(page, 'Parámetros compartidos por el equipo');
    text(
      '<b>Computadora nueva:</b> elija la misma carpeta del equipo y use <b>Recuperar mis proyectos</b> para traer las copias que usted publicó.',
    );
    text(
      '<b>Cambiar de responsable:</b> la app no traspasa un proyecto completo de una persona a otra. El libro de Excel del proyecto no lleva el cronograma, la transferencia y cierre ni el Levantamiento; no elimine un proyecto pensando que ya viajó completo.',
    );
    text(
      '<b>Versiones:</b> conviene que todo el equipo actualice a la vez; una versión anterior no lee lo que publica una nueva con datos nuevos.',
    );

    chapter('Reportes en PDF y HTML');
    await visit(page, '#/portafolio');
    await page.getByRole('tab', { name: /^Portafolio/ }).click();
    await top(page);
    steps(
      'En el Tablero, ponga los filtros y la fecha de corte, abra la pestaña y pulse <b>Exportar reporte</b>.',
      'Elija <b>PDF</b> para ver las páginas antes de guardarlas, o <b>HTML</b> para un archivo que se abre en el navegador, sin internet.',
    );
    await page.getByRole('button', { name: 'Exportar reporte' }).click();
    await shot(page, 'Elegir el formato');
    await saveTo('tablero.pdf');
    await page.getByRole('button', { name: 'PDF', exact: true }).click();
    await page.getByRole('dialog').locator('canvas').first().waitFor({ state: 'visible', timeout: 60_000 });
    await shot(page, 'Vista previa del PDF antes de guardar');
    await savePreview(page);
    await page.getByText('PDF guardado.').waitFor({ state: 'visible', timeout: 30_000 });

    text(
      'Cada pestaña guarda su propio reporte gráfico, con los filtros y el corte que usted puso. En <b>Portafolio</b> es el <b>reporte ejecutivo</b> (capítulo siguiente); con filtros se ofrece como «Reporte ejecutivo (filtrado)», para no reemplazar el del equipo. La pestaña <b>Datos</b> guarda su hoja en tabla, donde se busca, se filtra y se ordena.',
    );
    text(
      'El reporte de <b>Proyecto</b> abre con la misma ficha que el reporte ejecutivo filtrado a ese proyecto: salud, avance, presupuesto, ruta de Puntos de Control y matriz de riesgos (probabilidad a lo ancho, impacto hacia arriba).',
    );
    for (const [tab, file, name] of [
      [/^Proyecto/, 'proyecto.html', 'Proyecto'],
      [/^Riesgos/, 'riesgos.html', 'Riesgos'],
      [/^Hitos y beneficios/, 'hitos.html', 'Hitos y beneficios'],
      [/^Plantas/, 'plantas.html', 'Plantas'],
    ] as const) {
      await saveTo(file);
      await page.getByRole('tab', { name: tab }).click();
      await page.getByRole('button', { name: 'Exportar reporte' }).click();
      await page.getByRole('button', { name: 'HTML', exact: true }).click();
      await page.getByText('Reporte HTML guardado.').waitFor({ state: 'visible', timeout: 30_000 });
      await expect.poll(() => existsSync(path.join(out, file)), { timeout: 30_000 }).toBe(true);
      await browserShot(path.join(out, file), `El reporte de ${name} abierto en el navegador`);
    }

    chapter('Reporte ejecutivo');
    text(
      'Es una página con gráficos del portafolio, pensada para quien dirige: pocas palabras, un solo archivo que se abre en el navegador, sin internet. Se puede elegir uno o varios proyectos, ver la ficha de uno, cambiar entre tema claro y oscuro y abrir al final el detalle en tabla.',
    );
    text(
      '<b>Quién la publica:</b> un solo equipo. La casilla viene apagada; si dos equipos escribieran el mismo archivo, OneDrive crearía copias en conflicto. Con la casilla encendida y la app abierta, la app deja «Reporte ejecutivo.html» en la carpeta del equipo y lo actualiza cuando cambian los datos, propios o de una copia del equipo.',
    );
    const guest = [
      colleagueCopy(team, 'colega', 'P-015', 'Red de subestaciones (ejemplo)'),
      colleagueCopy(team, 'colega', 'P-016', 'Medición avanzada (ejemplo)'),
    ];
    await visit(page, '#/carpeta');
    await shot(
      page,
      'La casilla «Este equipo publica el reporte ejecutivo»',
      'section[aria-labelledby="h-exec"]',
    );
    steps(
      'En el equipo que va a publicarlo, abra <b>Carpeta del equipo</b> y marque <b>Este equipo publica el reporte ejecutivo</b>.',
      'Compruebe que aparece <b>Reporte ejecutivo.html</b> en la carpeta del equipo y compártalo con quien lo necesite: quien tenga acceso a la carpeta puede leerlo.',
      'Si la escritura falla (por ejemplo, sin OneDrive), <b>Mis proyectos</b> avisa y la app reintenta sola cada minuto; el archivo anterior no se daña.',
      'Desde la pestaña <b>Portafolio</b> del Tablero, <b>Exportar reporte › HTML</b> lo guarda a mano donde usted elija.',
    );
    await page.getByRole('checkbox', { name: 'Este equipo publica el reporte ejecutivo' }).check();
    const published = path.join(team, 'Reporte ejecutivo.html');
    await expect.poll(() => existsSync(published), { timeout: 30_000 }).toBe(true);
    await executiveShots(published);
    for (const file of guest) rmSync(file, { force: true });

    chapter('Transferencia y actas');
    steps(
      'Abra <b>Transferencia y cierre</b> del proyecto y complete entrega, verificación, pendientes, contratos y firmas.',
      'Pulse <b>Guardar transferencia</b>.',
      'Imprima cada acta: se abre la vista previa del PDF y desde ahí se guarda.',
    );
    await visit(page, `#/p/${ID}/transferencia`);
    await at(page, 'main .tabs');
    await shot(page, 'Transferencia y cierre: el veredicto de cada firma');
    await page.getByRole('button', { name: 'Guardar transferencia' }).click();
    const acta = page.getByRole('button', { name: 'Imprimir Acta de Transferencia' });
    await expect.poll(() => acta.isEnabled()).toBe(true);
    await top(page);
    await acta.click();
    await page.getByRole('dialog').locator('canvas').first().waitFor({ state: 'visible', timeout: 60_000 });
    await shot(page, 'Vista previa del Acta de Transferencia');
    await page.keyboard.press('Escape');

    chapter('Importar y exportar Excel');
    steps(
      'Para llevar un proyecto a Excel, abra su ficha y pulse <b>Exportar a Excel</b>.',
      'Para traerlo, en <b>Mis proyectos</b> pulse <b>Importar desde Excel</b>, revise la vista previa y confirme. «Deshacer importación» revierte la última.',
    );
    await visit(page, `#/p/${ID}`);
    await shot(page, 'Ficha del proyecto con «Exportar a Excel»');
    await saveTo('P-014.xlsx');
    await page.getByRole('button', { name: 'Exportar a Excel', exact: true }).click();
    await expect.poll(() => existsSync(path.join(out, 'P-014.xlsx')), { timeout: 30_000 }).toBe(true);
    await visit(page, '#/');
    await shot(page, 'Mis proyectos con «Importar desde Excel»');
    // Como en el equipo de quien recibe el libro: el proyecto todavía no está en su app.
    must('quitar', await pulse(page, 'projects.delete', ID));
    await page.reload();
    await waitForFirstScreen(page);
    await visit(page, '#/');
    await queueWorkbook(app, path.join(out, 'P-014.xlsx'));
    await page.getByRole('button', { name: 'Importar desde Excel' }).first().click();
    const pick = page.getByRole('button', { name: 'Elegir archivo .xlsx' });
    await pick.waitFor({ state: 'visible' });
    await shot(page, 'Importar desde Excel: primero se elige el libro');
    await pick.click();
    await page.getByText('P-014.xlsx').first().waitFor({ state: 'visible', timeout: 30_000 });
    await top(page);
    await shot(page, 'Vista previa de la importación: nada cambia hasta confirmar');
  } finally {
    await closeGracefully(session);
  }

  const index = chapters.map((c, i) => `<li><a href="#c${String(i + 1)}">${c.title}</a></li>`).join('');
  const body = chapters
    .map(
      (c, i) =>
        `<section id="c${String(i + 1)}"><h2>${String(i + 1)}. ${c.title}</h2>${c.blocks.join('\n')}</section>`,
    )
    .join('\n');
  const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Manual de usuario · PULSE PMO ${VERSION}</title>
<style>
body{max-width:960px;margin:0 auto;padding:24px;font:16px/1.55 "Segoe UI",system-ui,sans-serif;color:#211d17;background:#fff}
h1{font-size:28px;border-bottom:4px solid #ff8800;padding-bottom:8px}h2{font-size:21px;margin-top:40px}
figure{margin:16px 0}img{max-width:100%;border:1px solid #cfc6b6;border-radius:6px}figcaption{color:#5d5446;font-size:14px}
a{color:#a84600}
</style>
</head>
<body>
<h1>Manual de usuario de PULSE PMO ${VERSION}</h1>
<p>Los datos de las imágenes son inventados.</p>
<nav aria-label="Contenido"><ol>${index}</ol></nav>
${body}
</body>
</html>
`;
  expect(shots).toBeGreaterThanOrEqual(39);
  expect(html.toLowerCase()).not.toContain(userInfo().username.toLowerCase());
  writeFileSync(path.join(OUT, 'Manual de usuario.html'), html, 'utf8');
}, 600_000);
