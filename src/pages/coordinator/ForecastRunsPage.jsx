import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { generatePath, Link, useSearchParams } from "react-router";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  Dialog,
  EmptyState,
  Field,
  Icon,
  PageHeader,
  Pagination,
  Select,
  StatCard,
} from "@/components/ui";
import { useToast } from "@/hooks/useToast";
import { PATHS } from "@/routes/paths";
import { createForecastRun } from "@/services/api/coordinator/forecastRuns";
import { setPlanningTerm } from "@/services/api/coordinator/terms";
import { formatDate, formatNumber } from "@/utils/format";
import { ForecastState, TermField } from "./ForecastControls";
import {
  defaultCutoffId,
  defaultTermId,
  downloadForecastCsv,
  useForecastRuns,
  useForecastTerms,
} from "./forecastData";
import { termName } from "./forecastLabels";
import { PageTabs } from "./PageTabs";
import { FORECAST_TABS } from "./pageTabItems";

const PAGE_SIZE = 10;
const runId = (run) => run.id ?? run.forecast_run_id;
const runPath = (run) => generatePath(PATHS.coordinator.forecastRunDetails, { runId: runId(run) });
// Chronological order of a term: year, then spring < summer < fall.
const termOrder = (term) =>
  term.academic_year * 10 + ({ spring: 1, summer: 2, fall: 3 }[term.term_type] ?? 0);

export default function ForecastRunsPage() {
  const { t } = useTranslation("coordinatorForecastRuns");
  const { t: label } = useTranslation("coordinatorForecasts");
  const [params, setParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const terms = useForecastTerms(true);
  const termId = Number(params.get("termId")) || defaultTermId(terms.data);
  const runs = useForecastRuns(termId, true);
  const toast = useToast();
  const client = useQueryClient();
  const planning = useMutation({
    mutationFn: () => setPlanningTerm(termId),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["coordinator", "terms"] });
      toast.success(t("toast.planningTermSet"));
    },
    onError: (error) => toast.error(error.message),
  });
  const term = terms.data?.items.find((item) => item.id === termId);
  const rows = runs.data ?? [];
  const latest = rows.find((run) => run.status === "completed");
  const visible = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const cutoffName = (run) =>
    termName(label, { term_type: run.cutoff_term_type, academic_year: run.cutoff_academic_year });

  function exportRuns() {
    downloadForecastCsv(`forecast-runs-${termId}`, [
      [
        "run_id",
        "target_term",
        "cutoff_term",
        "status",
        "started_at",
        "courses",
        "incomplete_courses",
      ],
      ...rows.map((run) => [
        runId(run),
        termName(label, run),
        cutoffName(run),
        run.status,
        run.started_at,
        run.course_count,
        run.incomplete_course_count,
      ]),
    ]);
  }

  const columns = [
    {
      key: "run",
      header: t("log.run"),
      render: (run) => (
        <div className="flex min-w-0 flex-col">
          <Link to={runPath(run)} className="font-medium text-primary hover:underline">
            {formatDate(run.started_at, "datetime")}
          </Link>
          <span className="font-mono text-label-sm text-on-surface-variant">{runId(run)}</span>
        </div>
      ),
    },
    { key: "cutoff", header: t("log.cutoff"), render: cutoffName },
    {
      key: "status",
      header: t("log.status"),
      render: (run) => (
        <Badge tone={run.status === "completed" ? "success" : "info"} dot>
          {label(`statuses.${run.status}`, { defaultValue: run.status })}
        </Badge>
      ),
    },
    {
      key: "courses",
      header: t("log.courses"),
      align: "end",
      render: (run) => formatNumber(run.course_count),
    },
    {
      key: "incomplete",
      header: t("log.incomplete"),
      align: "end",
      render: (run) => formatNumber(run.incomplete_course_count),
    },
    {
      key: "actions",
      header: t("log.actions"),
      align: "end",
      render: (run) => (
        <Button as={Link} to={runPath(run)} variant="ghost" size="sm" iconEnd="arrow_forward">
          {t("log.details")}
        </Button>
      ),
    },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageTabs label="forecastTabs" items={FORECAST_TABS} />
      <PageHeader
        title={t("title")}
        description={t("description")}
        meta={
          <Badge tone="outline" className="font-mono">
            {t("engine")}
          </Badge>
        }
        actions={
          <>
            <Button
              variant="secondary"
              icon="event_available"
              onClick={() => planning.mutate()}
              disabled={
                !terms.data ||
                !termId ||
                terms.data.planning_term_id === termId ||
                planning.isPending
              }
            >
              {terms.data?.planning_term_id === termId
                ? t("planningTermIsSet")
                : t("setPlanningTerm")}
            </Button>
            <Button icon="add" onClick={() => setDialogOpen(true)} disabled={!terms.data}>
              {t("newRun")}
            </Button>
          </>
        }
      />

      <Card className="p-4">
        <div className="max-w-sm">
          <TermField
            terms={terms.data?.items ?? []}
            termId={termId}
            onChange={(value) => {
              setParams({ termId: value });
              setPage(1);
            }}
          />
        </div>
      </Card>

      {terms.isPending || runs.isLoading || terms.error || runs.error ? (
        <ForecastState
          pending={terms.isPending || runs.isLoading}
          error={terms.error ?? runs.error}
          retry={() => (terms.isError ? terms.refetch() : runs.refetch())}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label={t("stats.runs")}
              icon="history"
              value={formatNumber(rows.length)}
              hint={termName(label, term)}
            />
            <StatCard
              label={t("stats.latest")}
              icon="verified"
              value={latest ? formatDate(latest.finished_at, "datetime") : "—"}
              hint={
                latest ? t("stats.latestCutoff", { term: cutoffName(latest) }) : t("stats.none")
              }
            />
            <StatCard
              label={t("stats.courses")}
              icon="menu_book"
              value={latest ? formatNumber(latest.course_count) : "—"}
              hint={t("stats.coursesHint")}
            />
            <StatCard
              label={t("stats.incomplete")}
              icon="warning"
              value={latest ? formatNumber(latest.incomplete_course_count) : "—"}
              hint={t("stats.incompleteHint")}
            />
          </div>

          <Card className="min-w-0">
            <CardHeader
              title={t("log.title")}
              actions={
                <Button
                  variant="secondary"
                  icon="download"
                  onClick={exportRuns}
                  disabled={!rows.length}
                >
                  {t("log.export")}
                </Button>
              }
            />
            <DataTable
              columns={columns}
              rows={visible}
              getRowId={runId}
              minWidth={760}
              caption={t("log.title")}
              empty={
                <EmptyState
                  icon="search_off"
                  title={t("log.emptyTitle")}
                  description={t("log.emptyBody")}
                  className="py-0"
                />
              }
            />
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={rows.length}
              onPageChange={setPage}
              className="border-t border-outline-variant/70"
            />
          </Card>
        </>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {[
          { key: "engine", icon: "account_tree" },
          { key: "capacity", icon: "tune" },
          { key: "audit", icon: "description" },
        ].map((card) => (
          <Card key={card.key} className="p-5">
            <h2 className="flex items-center gap-2 font-serif text-headline-sm font-medium text-on-surface">
              <Icon name={card.icon} size={20} className="text-primary" />
              {t(`info.${card.key}Title`)}
            </h2>
            <p className="mt-2 text-body-sm text-on-surface-variant">{t(`info.${card.key}Body`)}</p>
          </Card>
        ))}
      </div>

      {dialogOpen && terms.data && (
        <NewRunDialog
          terms={terms.data.items}
          initialTarget={termId}
          onClose={() => setDialogOpen(false)}
          onCreated={(run) => {
            setDialogOpen(false);
            setParams({ termId: run.academic_term_id });
            setPage(1);
          }}
        />
      )}
    </div>
  );
}

function NewRunDialog({ terms, initialTarget, onClose, onCreated }) {
  const { t } = useTranslation("coordinatorForecastRuns");
  const { t: label } = useTranslation("coordinatorForecasts");
  const toast = useToast();
  const client = useQueryClient();
  const [target, setTarget] = useState(initialTarget ?? terms[0]?.id);
  const targetTerm = terms.find((term) => term.id === Number(target));
  // The cutoff must come before the target; the newest finalised such term is the default.
  const cutoffs = targetTerm ? terms.filter((term) => termOrder(term) < termOrder(targetTerm)) : [];
  const [cutoff, setCutoff] = useState(defaultCutoffId(cutoffs));
  const cutoffValue = cutoffs.some((term) => term.id === Number(cutoff))
    ? cutoff
    : defaultCutoffId(cutoffs);
  const cutoffTerm = cutoffs.find((term) => term.id === Number(cutoffValue));
  // termOrder is year * 10 + term, so a gap above 10 is more than a year.
  const isFarCutoff = cutoffTerm && termOrder(targetTerm) - termOrder(cutoffTerm) > 10;
  const mutation = useMutation({
    mutationFn: () =>
      createForecastRun({
        targetTermId: Number(target),
        informationCutoffTermId: Number(cutoffValue),
      }),
    onSuccess: async (run) => {
      await client.invalidateQueries({ queryKey: ["coordinator", "runs"] });
      await client.invalidateQueries({ queryKey: ["coordinator", "terms"] });
      toast.success(t("toast.created", { count: formatNumber(run.course_count) }));
      onCreated(run);
    },
  });
  const options = (list) => list.map((term) => ({ value: term.id, label: termName(label, term) }));

  return (
    <Dialog
      open
      onClose={onClose}
      title={t("dialog.title")}
      description={t("dialog.description")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            {t("dialog.cancel")}
          </Button>
          <Button
            type="submit"
            form="fr-new-run"
            icon="play_arrow"
            loading={mutation.isPending}
            disabled={!cutoffValue}
          >
            {t("dialog.submit")}
          </Button>
        </>
      }
    >
      <form
        id="fr-new-run"
        onSubmit={(event) => {
          event.preventDefault();
          mutation.mutate();
        }}
        className="flex flex-col gap-4"
      >
        <Field label={t("dialog.target")}>
          {(props) => (
            <Select
              {...props}
              value={target ?? ""}
              onChange={(event) => setTarget(event.target.value)}
              options={options(terms)}
            />
          )}
        </Field>
        <Field label={t("dialog.cutoff")} hint={t("dialog.cutoffHint")}>
          {(props) => (
            <Select
              {...props}
              value={cutoffValue ?? ""}
              onChange={(event) => setCutoff(event.target.value)}
              options={options(cutoffs)}
            />
          )}
        </Field>
        {!cutoffs.length && <Alert tone="warning">{t("dialog.noCutoff")}</Alert>}
        {isFarCutoff && <Alert tone="warning">{t("dialog.farCutoff")}</Alert>}
        <Alert tone="info">{t("dialog.note")}</Alert>
        {mutation.error && (
          <Alert tone="danger">{mutation.error.message || t("dialog.failed")}</Alert>
        )}
      </form>
    </Dialog>
  );
}
