import { useCallback, useEffect, useMemo, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { Client, PdfRequest } from '../../../../renderer/api';
import { NO_FILTERS } from '../../portfolio/aggregate-types';
import { summarize } from '../../portfolio/aggregate';
import { plantsView } from '../../portfolio/plants';
import { longDate, todayIso, when } from '../../../../renderer/ui/format';
import { PortfolioFilters, type ProjectOption } from './PortfolioFilters';
import { PortfolioHeader, PortfolioTitleRow } from './PortfolioHeader';
import { DataNotices, StaleNotice } from './PortfolioNotices';
import { PrintHeader, PrintNotice, usePrintPdf } from './PortfolioPrint';
import { EmptyState, LoadingState, NoFolderState, UnavailableState } from './PortfolioStates';
import { readLastTab, saveLastTab } from './portfolio-prefs';
import {
  dataNoticeCount,
  filterOptions,
  initialControls,
  plural,
  printFiltersText,
  viewOf,
  type ViewControls,
} from './portfolio-state';
import type { TabKey, RiskView, TabProps } from './tab-types';
import { TABS } from './tabs';
import { usePortfolio, useResolvedProjects } from './usePortfolio';
import './portfolio-common.css';
import './PortfolioScreen.css';

// Pantalla del Tablero del portafolio (T115; boceto aprobado 2026-12-06). Dueña de la carga, los filtros, el corte
// y la pestaña visible; las pestañas solo dibujan lo que reciben (`TabProps`). Los filtros viven aquí, en estado
// local: se reinician al abrir. Solo se recuerdan el tema (lo guarda la app) y la última pestaña.

export function PortfolioScreen({
  client,
  onChanged,
}: {
  client: Client;
  /** Se llama tras elegir carpeta, para que la app relea su estado. */
  onChanged: () => void | Promise<void>;
}) {
  const portfolio = usePortfolio(client);
  const { data, readAt, loading, failure, refresh } = portfolio;
  const today = useMemo(() => todayIso(), []);
  const [controls, setControls] = useState<ViewControls>(() => initialControls(today));
  const [tab, setTab] = useState<TabKey>(readLastTab);
  const [chooseError, setChooseError] = useState<string | null>(null);
  // Los filtros propios de Riesgos viven aquí para que su reporte los respete.
  const [riskView, setRiskView] = useState<RiskView>({ status: 'vigentes', level: null });
  const [benefitType, setBenefitType] = useState<string | null>(null);
  // Cambio de pestaña por un enlace o una fila (no por las flechas): el foco pasa al panel nuevo, no se pierde.
  const [panelFocus, setPanelFocus] = useState(0);
  const printer = usePrintPdf(client);

  const view = viewOf({ data, failure });
  const stale = data !== null && failure !== null;
  const { filters, includeClosed, cutoff } = controls;
  const projects = useResolvedProjects(data, cutoff);

  const summary = useMemo(
    () => (data === null ? null : summarize(projects, { cutoff, filters, includeClosed })),
    [data, projects, cutoff, filters, includeClosed],
  );
  // Todas las filas, sin filtros ni corte de cerrados: de ahí salen las opciones y el selector de proyecto.
  const everything = useMemo(
    () =>
      data === null ? [] : summarize(projects, { cutoff, filters: NO_FILTERS, includeClosed: true }).rows,
    [data, projects, cutoff],
  );
  // Cifras de la cabecera y tipos del filtro de la pestaña Plantas (los mismos datos que ella calcula).
  const plants = useMemo(
    () =>
      plantsView(projects, {
        cutoff,
        includeClosed,
        filters: { manager: filters.manager, ...controls.plants },
      }),
    [projects, cutoff, includeClosed, filters.manager, controls.plants],
  );
  const options = useMemo(() => (data === null ? null : filterOptions(everything, data)), [data, everything]);
  const projectOptions = useMemo<ProjectOption[]>(
    () =>
      [...everything]
        .sort((a, b) => a.key.localeCompare(b.key, 'es'))
        .map((r) => ({ key: r.key, name: r.name, closed: r.closed })),
    [everything],
  );
  // Si el proyecto elegido ya no está (otra lectura), o no se eligió ninguno: el primero abierto, si no, el primero.
  const projectKey =
    projectOptions.find((p) => p.key === controls.projectKey)?.key ??
    (projectOptions.find((p) => !p.closed) ?? projectOptions[0])?.key ??
    null;

  const selectTab = useCallback((next: TabKey, focus = false) => {
    setTab(next);
    saveLastTab(next);
    // Las seis pestañas siempre están en el documento: el foco puede pasar de una vez.
    if (focus) document.getElementById(`tab-${next}`)?.focus();
  }, []);

  const moveTo = useCallback(
    (next: TabKey) => {
      selectTab(next);
      setPanelFocus((n) => n + 1);
    },
    [selectTab],
  );
  useEffect(() => {
    if (panelFocus > 0) document.getElementById(`panel-${tab}`)?.focus();
    // Solo cuando se pide (`panelFocus`); no al cambiar de pestaña con las flechas, que ya mueven el foco.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panelFocus]);

  const choose = async () => {
    setChooseError(null);
    const result = await client.setup.chooseTeamFolder();
    if (!result.ok) {
      if (result.code !== 'Cancelled') setChooseError(result.message);
      return;
    }
    await onChanged();
    refresh();
  };

  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = TABS.findIndex((t) => t.key === tab);
    const last = TABS.length - 1;
    const target =
      e.key === 'ArrowRight'
        ? (at + 1) % TABS.length
        : e.key === 'ArrowLeft'
          ? (at + last) % TABS.length
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? last
              : null;
    if (target === null) return;
    e.preventDefault();
    const next = TABS[target];
    if (next !== undefined) selectTab(next.key, true);
  };

  const readText = readAt === null ? null : when(readAt.toISOString());
  const tabLabel = TABS.find((t) => t.key === tab)?.label ?? '';
  const printRequest = (): PdfRequest => {
    // `readyToSign` no viaja: el contrato de impresión (strict) no lo conoce y la pantalla no lo activa.
    const { file, manager, projectType, level, health } = filters;
    return {
      tab,
      filters: { file, manager, projectType, level, health, includeClosed },
      ...(tab === 'plantas' ? { plants: controls.plants } : {}),
      cutoff,
    };
  };
  /** El reporte para gerencia de la pestaña visible; `null` = todavía imprime su hoja. */
  const gerencia = (format: 'html' | 'pdf') => {
    if (tab === 'portafolio') {
      const args = { cutoff, filters: printRequest().filters };
      return format === 'pdf'
        ? () => client.report.portfolio({ ...args, format })
        : () => client.report.portfolio({ ...args, format });
    }
    if (tab === 'proyecto' && projectKey !== null) {
      const args = { key: projectKey, cutoff };
      return format === 'pdf'
        ? () => client.report.project({ ...args, format })
        : () => client.report.project({ ...args, format });
    }
    if (tab === 'riesgos') {
      const args = { cutoff, filters: printRequest().filters, ...riskView };
      return format === 'pdf'
        ? () => client.report.risks({ ...args, format })
        : () => client.report.risks({ ...args, format });
    }
    if (tab === 'hitos') {
      const args = { cutoff, filters: printRequest().filters, benefitType };
      return format === 'pdf'
        ? () => client.report.milestones({ ...args, format })
        : () => client.report.milestones({ ...args, format });
    }
    if (tab === 'plantas') {
      const args = { cutoff, filters: printRequest().filters, plants: controls.plants };
      return format === 'pdf'
        ? () => client.report.plants({ ...args, format })
        : () => client.report.plants({ ...args, format });
    }
    return null;
  };
  const badge = (n: number, tone: 'crit' | 'warn', one: string, many: string) =>
    n === 0 ? null : (
      <span className={`cnt ${tone}`} aria-label={plural(n, one, many)}>
        {n}
      </span>
    );
  const counters: Partial<Record<TabKey, ReactNode>> =
    summary === null || data === null
      ? {}
      : {
          riesgos: badge(
            summary.kpis.highRisks.count,
            'crit',
            'riesgo Alto vigente',
            'riesgos Altos vigentes',
          ),
          hitos: badge(summary.kpis.overdueMilestones.count, 'warn', 'hito vencido', 'hitos vencidos'),
          datos: badge(dataNoticeCount(data), 'warn', 'aviso', 'avisos'),
        };

  const tabProps: TabProps | null =
    data === null || summary === null
      ? null
      : {
          summary,
          projects,
          load: data,
          cutoff,
          filters,
          includeClosed,
          plantFilters: controls.plants,
          riskView,
          onRiskView: setRiskView,
          benefitType,
          onBenefitType: setBenefitType,
          projectKey,
          openProject: (key) => {
            setControls((c) => ({ ...c, projectKey: key }));
            moveTo('proyecto');
          },
          goTab: moveTo,
        };

  return (
    <>
      <PortfolioHeader
        view={view}
        load={data}
        summary={summary}
        cutoff={cutoff}
        readAt={readAt}
        stale={stale}
        plants={tab === 'plantas' ? plants.totals : null}
      />
      {view === 'data' && options !== null ? (
        <PrintHeader
          tabLabel={tabLabel}
          cutoffText={longDate(cutoff)}
          filtersText={printFiltersText(tab, controls, options, projectKey)}
          readText={readText === null ? null : `${stale ? 'Última lectura buena ' : 'Leído '}${readText}`}
          plants={
            tab === 'plantas'
              ? `${plural(plants.totals.plants, 'planta', 'plantas')} · ${String(plants.totals.mw).replace('.', ',')} MW`
              : null
          }
        />
      ) : null}
      {view === 'loading' ? <LoadingState /> : null}
      {view === 'noFolder' ? (
        <NoFolderState onChoose={() => void choose()} chooseError={chooseError} />
      ) : null}
      {view === 'unavailable' ? (
        <UnavailableState onChoose={() => void choose()} onRefresh={refresh} chooseError={chooseError} />
      ) : null}
      {view === 'empty' && data !== null ? (
        <EmptyState
          onChoose={() => void choose()}
          onRefresh={refresh}
          chooseError={chooseError}
          fileCount={data.files.length}
          problems={data.problems}
        />
      ) : null}
      {view === 'data' && data !== null && summary !== null && options !== null && tabProps !== null ? (
        <div className="portfolio">
          <PortfolioTitleRow
            summary={summary}
            readAt={readAt}
            stale={stale}
            onRefresh={refresh}
            refreshing={loading}
            onPrint={() => {
              const report = gerencia('pdf');
              void (report === null ? printer.print(printRequest()) : printer.teamReport(report, 'pdf'));
            }}
            onHtml={() => {
              const report = gerencia('html');
              // Las pestañas sin reporte propio guardan su hoja como siempre.
              void (report !== null
                ? printer.teamReport(report, 'html')
                : printer.saveHtml(
                    `Tablero-${tabLabel.replace(/\s+/g, '-')}-${cutoff}`,
                    `Tablero del portafolio · ${tabLabel}`,
                  ));
            }}
            printing={printer.printing}
            plants={tab === 'plantas'}
          />
          <PrintNotice note={printer.note} />
          {printer.preview}
          <div className="tabs" role="tablist" aria-label="Secciones del Tablero" onKeyDown={onTabKey}>
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                id={`tab-${t.key}`}
                aria-controls={`panel-${t.key}`}
                aria-selected={tab === t.key}
                tabIndex={tab === t.key ? 0 : -1}
                onClick={() => selectTab(t.key)}
              >
                {t.label}
                {counters[t.key]}
              </button>
            ))}
          </div>
          {tab === 'datos' ? null : (
            <PortfolioFilters
              tab={tab}
              controls={controls}
              options={options}
              projects={projectOptions}
              projectKey={projectKey}
              plantTypes={plants.types}
              today={today}
              onChange={setControls}
            />
          )}
          {stale ? <StaleNotice readText={readText} onRetry={refresh} /> : null}
          {tab === 'portafolio' ? <DataNotices load={data} goTab={moveTo} /> : null}
          {TABS.map(({ key, Component }) => (
            <div
              key={key}
              role="tabpanel"
              id={`panel-${key}`}
              aria-labelledby={`tab-${key}`}
              tabIndex={0}
              hidden={tab !== key}
            >
              {tab === key ? <Component {...tabProps} /> : null}
            </div>
          ))}
        </div>
      ) : null}
    </>
  );
}
