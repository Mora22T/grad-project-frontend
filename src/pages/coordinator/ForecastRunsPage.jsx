import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
  Input,
  PageHeader,
  Pagination,
  Select,
  StatCard,
  Switch,
} from "@/components/ui";
import { useToast } from "@/hooks/useToast";
import { PATHS } from "@/routes/paths";
import {
  createForecastRun,
  exportForecastRuns,
  listOfferableCourses,
} from "@/services/api/coordinator/forecastRuns";
import { setPlanningTerm } from "@/services/api/coordinator/terms";
import { formatDate, formatNumber } from "@/utils/format";
import { ForecastState, TermField } from "./ForecastControls";
import {
  defaultCutoffId,
  defaultTermId,
  saveCsvText,
  useForecastRuns,
  useForecastTerms,
} from "./forecastData";
import { termName, parseMethodLabel } from "./forecastLabels";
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
  // The engine and code version come from the newest completed run's own label, not from a fixed text.
  const parsed = latest ? parseMethodLabel(latest.method_label) : null;
  const engineText = parsed?.method ? [parsed.method.split(";")[0], parsed.code].filter(Boolean).join(" · ") : null;
  const visible = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const cutoffName = (run) =>
    termName(label, { term_type: run.cutoff_term_type, academic_year: run.cutoff_academic_year });

  // The server builds the detailed file: every run of the term, every course, all result columns.
  const exporting = useMutation({
    mutationFn: () => exportForecastRuns({ termId }),
    onSuccess: (csv) => saveCsvText(`forecast-runs-${termId}`, String(csv)),
    onError: (error) => toast.error(error.message),
  });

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
          engineText ? (
            <Badge tone="outline" className="font-mono" title={latest.method_label}>
              {engineText}
            </Badge>
          ) : null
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
                  onClick={() => exporting.mutate()}
                  loading={exporting.isPending}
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
          latestStarter={terms.data.latest_starter_term}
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

function NewRunDialog({ terms, latestStarter, initialTarget, onClose, onCreated }) {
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
  // Terms after the newest starter in the data, up to the target: the coordinator may state expected starters.
  // Summer has no first-year starters. Blank = none. The server treats starters as old bylaw (the data has no 2025-bylaw student).
  const [intake, setIntake] = useState({});
  const intakeTerms =
    latestStarter && targetTerm
      ? terms
          .filter(
            (term) =>
              term.term_type !== "summer" &&
              termOrder(term) > termOrder(latestStarter) &&
              termOrder(term) <= termOrder(targetTerm),
          )
          .sort((a, b) => termOrder(a) - termOrder(b))
      : [];
  const expectedIntake = intakeTerms
    .filter((term) => Number(intake[term.id]?.count) > 0)
    .map((term) => ({
      termId: term.id,
      count: Number(intake[term.id].count),
    }));
  // Both on by default: students do register without a prerequisite and above the credit cap (design v5 section 5).
  const [outside, setOutside] = useState(true);
  const [aboveCap, setAboveCap] = useState(true);
  // What sections are sized on: P70 by default (backtest 2024-2026), the mean or P80 by choice.
  const [sizing, setSizing] = useState("p70");
  // Courses marked as offered in the target season (they may have no history there).
  const [offered, setOffered] = useState([]);
  const [courseQuery, setCourseQuery] = useState("");
  // Typed headcount per marked course (by id, as typed). Empty = no estimate: the course shows a low-confidence badge.
  const [estimates, setEstimates] = useState({});
  const courses = useQuery({ queryKey: ["coordinator", "offerable-courses"], queryFn: listOfferableCourses, staleTime: 5 * 60 * 1000 });
  const needle = courseQuery.trim().toLowerCase();
  const matches = needle
    ? (courses.data?.items ?? [])
        .filter((course) => !offered.some((item) => item.id === course.id) && `${course.code} ${course.title}`.toLowerCase().includes(needle))
        .slice(0, 6)
    : [];
  const setIntakeCount = (id, count) => setIntake((current) => ({ ...current, [id]: { count } }));
  const mutation = useMutation({
    mutationFn: () =>
      createForecastRun({
        targetTermId: Number(target),
        informationCutoffTermId: Number(cutoffValue),
        expectedIntake,
        includeOutsidePrerequisites: outside,
        includeAboveCapExceptions: aboveCap,
        sizingLevel: sizing,
        offeredCourseIds: offered.map((course) => course.id),
        offeredEstimates: offered
          .filter((course) => estimates[course.id] !== undefined && estimates[course.id] !== "" && Number.isFinite(Number(estimates[course.id])))
          .map((course) => ({ courseId: course.id, headcount: Number(estimates[course.id]) })),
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
        {intakeTerms.length > 0 && (
          <fieldset className="flex flex-col gap-3 rounded-lg border border-outline-variant p-3">
            <legend className="px-1 text-label-lg">{t("dialog.intake.title")}</legend>
            <p className="text-body-sm text-on-surface-variant">
              {t("dialog.intake.body", { term: termName(label, latestStarter) })}
            </p>
            {intakeTerms.map((term) => (
              <div key={term.id} className="grid grid-cols-[1fr_6rem] items-center gap-2">
                <span className="text-body-sm">{termName(label, term)}</span>
                <Input
                  type="number"
                  min="0"
                  max="5000"
                  inputMode="numeric"
                  aria-label={t("dialog.intake.count", { term: termName(label, term) })}
                  placeholder="0"
                  value={intake[term.id]?.count ?? ""}
                  onChange={(event) => setIntakeCount(term.id, event.target.value)}
                />
              </div>
            ))}
            <Alert tone="warning">{t("dialog.intake.assumption")}</Alert>
          </fieldset>
        )}
        <fieldset className="flex flex-col gap-3 rounded-lg border border-outline-variant p-3">
          <legend className="px-1 text-label-lg">{t("dialog.offered.title")}</legend>
          <p className="text-body-sm text-on-surface-variant">{t("dialog.offered.body")}</p>
          <Input
            type="search"
            aria-label={t("dialog.offered.search")}
            placeholder={t("dialog.offered.search")}
            value={courseQuery}
            onChange={(event) => setCourseQuery(event.target.value)}
          />
          {matches.length > 0 && (
            <ul className="flex flex-col gap-1" aria-label={t("dialog.offered.results")}>
              {matches.map((course) => (
                <li key={course.id}>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    icon="add"
                    className="h-auto w-full justify-start whitespace-normal text-start"
                    onClick={() => {
                      setOffered((current) => [...current, course]);
                      setCourseQuery("");
                    }}
                  >
                    <bdi>{course.code}</bdi> · {course.title}
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {needle && !matches.length && !courses.isPending && (
            <p className="text-body-sm text-on-surface-variant">{t("dialog.offered.none")}</p>
          )}
          {offered.length > 0 && (
            <ul className="flex flex-col gap-2" aria-label={t("dialog.offered.marked")}>
              {offered.map((course) => (
                <li key={course.id} className="flex flex-wrap items-center gap-2">
                  <Badge tone="info">
                    <bdi>{course.code}</bdi>
                    <button
                      type="button"
                      className="ms-2 inline-flex"
                      aria-label={t("dialog.offered.remove", { code: course.code })}
                      onClick={() => {
                        setOffered((current) => current.filter((item) => item.id !== course.id));
                        setEstimates((current) => Object.fromEntries(Object.entries(current).filter(([id]) => id !== String(course.id))));
                      }}
                    >
                      <Icon name="close" size={14} />
                    </button>
                  </Badge>
                  <Input
                    type="number"
                    min="0"
                    max="5000"
                    inputMode="numeric"
                    className="w-32"
                    aria-label={`${t("dialog.offered.estimate")}: ${course.code}`}
                    placeholder={t("dialog.offered.estimate")}
                    value={estimates[course.id] ?? ""}
                    onChange={(event) => setEstimates((current) => ({ ...current, [course.id]: event.target.value }))}
                  />
                </li>
              ))}
            </ul>
          )}
          {offered.length > 0 && <p className="text-body-sm text-on-surface-variant">{t("dialog.offered.estimateHint")}</p>}
          {offered.length > 0 && <Alert tone="warning">{t("dialog.offered.rough")}</Alert>}
        </fieldset>
        <fieldset className="flex flex-col gap-3 rounded-lg border border-outline-variant p-3">
          <legend className="px-1 text-label-lg">{t("dialog.switches.title")}</legend>
          <div className="flex flex-col gap-1">
            <Switch
              label={t("dialog.switches.outside")}
              checked={outside}
              onChange={setOutside}
            />
            <p className="ps-[3.25rem] text-body-sm text-on-surface-variant">
              {t("dialog.switches.outsideHint")}
            </p>
          </div>
          <div className="flex flex-col gap-1">
            <Switch
              label={t("dialog.switches.aboveCap")}
              checked={aboveCap}
              onChange={setAboveCap}
            />
            <p className="ps-[3.25rem] text-body-sm text-on-surface-variant">
              {t("dialog.switches.aboveCapHint")}
            </p>
          </div>
          <p className="text-body-sm text-on-surface-variant">{t("dialog.switches.scope")}</p>
        </fieldset>
        <fieldset className="flex flex-col gap-3 rounded-lg border border-outline-variant p-3">
          <legend className="px-1 text-label-lg">{t("dialog.sizing.title")}</legend>
          <Field label={t("dialog.sizing.label")} hint={t("dialog.sizing.hint")}>
            {(props) => (
              <Select
                {...props}
                value={sizing}
                onChange={(event) => setSizing(event.target.value)}
                options={["p70", "mean", "p80"].map((value) => ({ value, label: t(`dialog.sizing.options.${value}`) }))}
              />
            )}
          </Field>
        </fieldset>
        <Alert tone="info">{t("dialog.note")}</Alert>
        {mutation.error && (
          <Alert tone="danger">{mutation.error.message || t("dialog.failed")}</Alert>
        )}
      </form>
    </Dialog>
  );
}
