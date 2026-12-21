import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { generatePath, Link, useParams } from "react-router";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  EmptyState,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  StatCard,
} from "@/components/ui";
import { PATHS } from "@/routes/paths";
import {
  getRunAccuracy,
  listForecastRuns,
  listRunCourses,
  listRunPools,
} from "@/services/api/coordinator/forecastRuns";
import { formatDate, formatNumber, formatWhole } from "@/utils/format";
import { ForecastState } from "./ForecastControls";
import {
  allPages,
  bylawTotals,
  BYLAW_CODES,
  COMPONENTS,
  downloadForecastCsv,
  forecastUrl,
  previousYearCells,
  roundSeats,
} from "./forecastData";
import { courseMark, parseMethodLabel, termName } from "./forecastLabels";

// Where the registration data stops, and what was added by hand for later starters (a run for a later term).
function IntakeNotice({ run, t, label }) {
  const latest = run.latest_starter_term;
  const target = { academic_year: run.academic_year, term_type: run.term_type };
  const order = (term) => term.academic_year * 10 + ({ spring: 1, summer: 2, fall: 3 }[term.term_type] ?? 0);
  if (!latest || order(target) <= order(latest)) return null;
  const entries = run.expected_intake ?? [];
  const list = entries
    .map((entry) =>
      t("intake.entry", {
        count: formatNumber(entry.student_count),
        term: termName(label, entry),
        bylaw: t(`bylaws.${entry.bylaw_code}`, { defaultValue: entry.bylaw_code }),
      }),
    )
    .join("; ");
  return (
    <Alert tone="warning" title={t("intake.title")}>
      {entries.length
        ? t("intake.someBody", { term: termName(label, latest), list })
        : t("intake.noneBody", { term: termName(label, latest) })}
    </Alert>
  );
}

const PAGE_SIZE = 15;
const paths = PATHS.coordinator;
const headcount = (value) =>
  formatWhole(value);
const count = (value) => (value == null ? "—" : formatNumber(value));
const whole = (value) => (value == null ? "—" : formatNumber(Math.round(Number(value))));
const percent = (value) =>
  value == null ? "—" : `${formatNumber(Number(value) * 100, { maximumFractionDigits: 1 })}%`;
const range = (row) =>
  row.headcount_low == null || row.headcount_high == null
    ? "—"
    : `${whole(row.headcount_low)} – ${whole(row.headcount_high)}`;

export default function ForecastRunDetailsPage() {
  const { t } = useTranslation("coordinatorForecastRunDetails");
  const { t: label } = useTranslation("coordinatorForecasts");
  const { runId } = useParams();
  const courses = useQuery({
    queryKey: ["coordinator", "courses", runId],
    queryFn: () => allPages((page) => listRunCourses(runId, page)),
  });
  const first = courses.data?.[0];
  const runs = useQuery({
    queryKey: ["coordinator", "runs", first?.academic_term_id],
    enabled: Boolean(first),
    queryFn: () =>
      allPages((page) => listForecastRuns({ termId: first.academic_term_id, ...page })),
  });
  const run = runs.data?.find((row) => (row.id ?? row.forecast_run_id) === runId);
  const pools = useQuery({
    queryKey: ["coordinator", "pools", runId],
    queryFn: () => listRunPools(runId),
  });

  if (courses.isPending || courses.isError) {
    return (
      <Page t={t}>
        {courses.error?.status === 404 ? (
          <EmptyState
            icon="search_off"
            title={t("notFound")}
            action={
              <Button as={Link} to={paths.forecastRuns} variant="secondary">
                {t("backToRuns")}
              </Button>
            }
          />
        ) : (
          <ForecastState
            pending={courses.isPending}
            error={courses.error}
            retry={courses.refetch}
          />
        )}
      </Page>
    );
  }

  const rows = courses.data;
  const label_ = parseMethodLabel(run?.method_label);
  // The level this run's sections were sized on (mean, p70 or p80; null for a run without a prediction).
  const level = rows.find((row) => row.sizing_level)?.sizing_level ?? null;
  const route = { termId: first?.academic_term_id, runId };
  const totals = bylawTotals(rows);
  const sections = COMPONENTS.map((component) => ({
    component,
    total: rows.reduce((sum, row) => sum + (row[`implied_${component}_sections`] ?? 0), 0),
  }));
  const decided = rows.filter((row) => row.decision_status === "decided").length;

  return (
    <Page
      t={t}
      title={run ? t("titleFor", { term: termName(label, run) }) : t("title")}
      meta={
        <span className="flex flex-wrap items-center gap-2">
          <Badge tone="success" dot>
            {label(`statuses.${run?.status ?? "completed"}`)}
          </Badge>
          <Badge tone="outline" className="font-mono">
            {runId}
          </Badge>
        </span>
      }
      actions={
        <>
          <Button
            as={Link}
            to={forecastUrl(paths.courseForecasts, route)}
            variant="secondary"
            icon="table_chart"
          >
            {t("openCourses")}
          </Button>
          <Button
            as={Link}
            to={forecastUrl(paths.sections, route)}
            variant="secondary"
            icon="view_week"
          >
            {t("openSections")}
          </Button>
          <Button as={Link} to={forecastUrl(paths.decisions, route)} icon="task_alt">
            {t("openDecisions")}
          </Button>
        </>
      }
    >
      {run && (
        <Card className="p-4">
          <dl className="grid gap-3 text-body-sm sm:grid-cols-2 lg:grid-cols-5">
            <Fact term={t("facts.target")} value={termName(label, run)} />
            <Fact
              term={t("facts.cutoff")}
              value={termName(label, {
                term_type: run.cutoff_term_type,
                academic_year: run.cutoff_academic_year,
              })}
            />
            <Fact term={t("facts.started")} value={formatDate(run.started_at, "datetime")} />
            <Fact term={t("facts.method")} value={label_.method ?? run.method_label ?? "—"} />
            <Fact
              term={t("facts.code")}
              value={label_.code ? <span className="font-mono">{label_.code}</span> : "—"}
            />
          </dl>
          {label_.isPrediction && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge tone={label_.outsideIncluded ? "success" : "warning"}>
                {t(label_.outsideIncluded ? "switches.outsideOn" : "switches.outsideOff")}
              </Badge>
              <Badge tone={label_.aboveCapIncluded ? "success" : "warning"}>
                {t(label_.aboveCapIncluded ? "switches.aboveCapOn" : "switches.aboveCapOff")}
              </Badge>
            </div>
          )}
        </Card>
      )}

      {run && <IntakeNotice run={run} t={t} label={label} />}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={t("stats.courses")}
          icon="menu_book"
          value={count(rows.length)}
          hint={t("stats.coursesHint")}
        />
        <StatCard
          label={t("stats.incomplete")}
          icon="warning"
          value={count(rows.filter((row) => row.is_incomplete).length)}
          hint={t("stats.incompleteHint")}
        />
        <StatCard
          label={t("stats.sections")}
          icon="view_week"
          value={sections.map((item) => count(item.total)).join(" / ")}
          hint={t("stats.sectionsHint")}
        />
        <StatCard
          label={t("stats.decided")}
          icon="task_alt"
          value={`${count(decided)} / ${count(rows.length)}`}
          hint={t("stats.decidedHint")}
        />
      </div>

      <Card className="p-5">
        <CardHeader
          title={t("byBylaw.title")}
          subtitle={t("byBylaw.subtitle")}
          className="p-0 pb-3"
        />
        <div className="grid gap-3 sm:grid-cols-2">
          {BYLAW_CODES.map((code) => (
            <div key={code} className="rounded-md border border-outline-variant p-4">
              <p className="text-label-md text-on-surface-variant">{t(`bylaws.${code}`)}</p>
              <p className="font-serif text-headline-md font-medium text-on-surface">
                {headcount(totals.find((item) => item.bylaw === code)?.headcount ?? 0)}
              </p>
              <p className="text-body-sm text-on-surface-variant">
                {t("byBylaw.courses", {
                  count: rows.filter((row) => row.bylaw_code === code).length,
                })}
              </p>
            </div>
          ))}
        </div>
      </Card>

      {level && <Alert tone="info">{t("sizing", { level: t(`levels.${level}`) })}</Alert>}

      {level && <SectionsByLevel rows={rows} level={level} t={t} />}

      {run && <AccuracyCard runId={runId} t={t} />}

      {rows.every((row) => Number(row.predicted_headcount) === 0) && (
        <Alert tone="info">{t("noDemand")}</Alert>
      )}

      {pools.data?.items?.length > 0 && (
        <Card className="p-5">
          <CardHeader title={t("intake.pools.title")} subtitle={t("intake.pools.subtitle")} className="p-0 pb-3" />
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {pools.data.items.map((pool) => (
              <div key={pool.elective_pool_id} className="min-w-0 rounded-md border border-outline-variant p-3">
                <dt className="break-words text-label-md text-on-surface-variant">{pool.pool_name}</dt>
                <dd className="font-serif text-headline-sm font-medium text-on-surface">
                  {headcount(pool.predicted_headcount)}
                </dd>
              </div>
            ))}
          </dl>
        </Card>
      )}

      <CourseTable rows={rows} route={route} />
    </Page>
  );
}

// Sections the run's courses would need at each sizing level (lecture / tutorial / lab), from the server's per-row
// counts; the run's own level is marked. Runs made before P70 existed have no P70 numbers.
function SectionsByLevel({ rows, level, t }) {
  const predicted = rows.filter((row) => row.sections_by_level);
  return (
    <Card className="p-5">
      <CardHeader title={t("byLevel.title")} subtitle={t("byLevel.subtitle")} className="p-0 pb-3" />
      <div className="grid gap-3 sm:grid-cols-3">
        {["mean", "p70", "p80"].map((key) => {
          const stored = predicted.every((row) => row.sections_by_level[key] != null);
          const totals = COMPONENTS.map((component) =>
            predicted.reduce((sum, row) => sum + (row.sections_by_level[key]?.[component] ?? 0), 0),
          );
          return (
            <div
              key={key}
              className={`min-w-0 rounded-md border p-4 ${key === level ? "border-primary bg-primary-container/30" : "border-outline-variant"}`}
            >
              <p className="flex flex-wrap items-center gap-2 text-label-md text-on-surface-variant">
                <span>{t(`levelsShort.${key}`)}</span>
                {key === level && <Badge tone="success">{t("byLevel.used")}</Badge>}
              </p>
              <p className="font-serif text-headline-sm font-medium text-on-surface">
                {stored ? totals.map((value) => count(value)).join(" / ") : "—"}
              </p>
              {!stored && <p className="text-body-sm text-on-surface-variant">{t("byLevel.notStored")}</p>}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function Page({ t, title, meta, actions, children }) {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <Button
        as={Link}
        to={paths.forecastRuns}
        variant="ghost"
        size="sm"
        icon="arrow_back"
        className="self-start"
      >
        {t("backToRuns")}
      </Button>
      <PageHeader
        title={title ?? t("title")}
        description={t("description")}
        meta={meta}
        actions={actions}
      />
      {children}
    </div>
  );
}

function Fact({ term, value }) {
  return (
    <div>
      <dt className="text-label-sm text-on-surface-variant">{term}</dt>
      <dd className="font-medium text-on-surface">{value}</dd>
    </div>
  );
}

function CourseTable({ rows, route }) {
  const { t } = useTranslation("coordinatorForecastRunDetails");
  const [search, setSearch] = useState("");
  const [bylaw, setBylaw] = useState("");
  const [page, setPage] = useState(1);
  const text = search.trim().toLowerCase();
  const matching = rows
    .filter(
      (row) =>
        (!bylaw || row.bylaw_code === bylaw) &&
        (!text || `${row.course_code} ${row.course_title}`.toLowerCase().includes(text)),
    )
    .sort(
      (a, b) =>
        Number(b.predicted_headcount) - Number(a.predicted_headcount) ||
        a.course_code.localeCompare(b.course_code),
    );
  const visible = matching.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const detailPath = (row) =>
    forecastUrl(generatePath(paths.courseForecastDetails, { courseId: row.course_id }), route);

  const columns = [
    {
      key: "course",
      header: t("table.course"),
      render: (row) => (
        <div className="flex min-w-0 flex-col">
          <Link to={detailPath(row)} className="font-medium text-primary hover:underline">
            {row.course_code}
          </Link>
          <span className="text-body-sm text-on-surface-variant">{row.course_title}</span>
          {courseMark(row.source_reference) === "estimate" && <Badge tone="info" className="mt-1 w-fit">{t("table.estimate")}</Badge>}
          {courseMark(row.source_reference) === "low" && <Badge tone="warning" className="mt-1 w-fit" title={t("table.lowConfidenceTip")}>{t("table.lowConfidence")}</Badge>}
        </div>
      ),
    },
    {
      key: "bylaw",
      header: t("table.bylaw"),
      render: (row) => t(`bylaws.${row.bylaw_code}`, { defaultValue: row.bylaw_code }),
    },
    {
      key: "headcount",
      header: t("table.headcount"),
      align: "end",
      render: (row) => headcount(row.predicted_headcount),
    },
    {
      key: "range",
      header: t("table.range"),
      align: "end",
      render: range,
    },
    {
      key: "sizedOn",
      header: t("table.sizedOn"),
      align: "end",
      render: (row) => whole(row.sized_on),
    },
    {
      key: "sections",
      header: t("table.sections"),
      align: "end",
      render: (row) => COMPONENTS.map((c) => count(row[`implied_${c}_sections`])).join(" / "),
    },
    {
      key: "method",
      header: t("table.method"),
      render: (row) => t(`methods.${row.method}`, { defaultValue: row.method }),
    },
    {
      key: "status",
      header: t("table.status"),
      render: (row) =>
        row.is_incomplete ? (
          <Badge tone="warning">{t("table.incomplete")}</Badge>
        ) : (
          <Badge tone="success">{t("table.complete")}</Badge>
        ),
    },
  ];

  return (
    <Card className="min-w-0">
      <CardHeader
        title={t("table.title")}
        actions={
          <>
            <SearchInput
              aria-label={t("table.search")}
              placeholder={t("table.search")}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              className="w-56"
            />
            <Select
              aria-label={t("table.bylaw")}
              className="w-44"
              value={bylaw}
              onChange={(event) => {
                setBylaw(event.target.value);
                setPage(1);
              }}
              options={[
                { value: "", label: t("table.allBylaws") },
                ...BYLAW_CODES.map((code) => ({ value: code, label: t(`bylaws.${code}`) })),
              ]}
            />
            <Button
              variant="secondary"
              icon="download"
              onClick={() =>
                downloadForecastCsv(`forecast-run-${route.runId}`, [
                  [
                    "Course code",
                    "Course title",
                    "Bylaw",
                    "Expected students",
                    "Same term last year",
                    "Registered last year",
                    "Change on last year",
                    "Change on last year (%)",
                    "Likely range low",
                    "Likely range high",
                    "Sections sized on",
                    "Sizing level",
                    "Lecture sections needed",
                    "Tutorial sections needed",
                    "Lab sections needed",
                    "How it was estimated",
                    "Needs a data check",
                  ],
                  ...matching.map((row) => [
                    row.course_code,
                    row.course_title,
                    row.bylaw_code,
                    roundSeats(row.predicted_headcount),
                    ...previousYearCells(row),
                    roundSeats(row.headcount_low),
                    roundSeats(row.headcount_high),
                    roundSeats(row.sized_on),
                    row.sizing_level,
                    row.implied_lecture_sections,
                    row.implied_tutorial_sections,
                    row.implied_lab_sections,
                    row.method,
                    row.is_incomplete ? "Yes" : "No",
                  ]),
                ])
              }
            >
              {t("table.export")}
            </Button>
          </>
        }
      />
      <DataTable
        columns={columns}
        rows={visible}
        getRowId={(row) => row.offering_forecast_id}
        minWidth={980}
        caption={t("table.title")}
        empty={<EmptyState icon="search_off" title={t("table.empty")} className="py-0" />}
      />
      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={matching.length}
        onPageChange={setPage}
        className="border-t border-outline-variant/70"
      />
    </Card>
  );
}

// The run against the registrations the data already holds for its term (nothing to show for a term still ahead).
function AccuracyCard({ runId, t }) {
  const accuracy = useQuery({
    queryKey: ["coordinator", "accuracy", runId],
    queryFn: () => getRunAccuracy(runId),
  });
  if (accuracy.isPending) return null;
  if (accuracy.isError) {
    return (
      <Card className="p-5">
        <ForecastState error={accuracy.error} retry={accuracy.refetch} />
      </Card>
    );
  }
  const data = accuracy.data;
  const largest = [...data.items]
    .sort((a, b) => Math.abs(b.difference) - Math.abs(a.difference))
    .slice(0, 5);
  const columns = [
    {
      key: "course",
      header: t("accuracy.course"),
      render: (row) => (
        <div className="flex min-w-0 flex-col">
          <span className="font-medium">{row.course_code}</span>
          <span className="text-body-sm text-on-surface-variant">{row.course_title}</span>
        </div>
      ),
    },
    { key: "forecast", header: t("accuracy.forecast"), align: "end", render: (row) => whole(row.forecast) },
    { key: "registered", header: t("accuracy.registered"), align: "end", render: (row) => count(row.registered) },
    {
      key: "difference",
      header: t("accuracy.difference"),
      align: "end",
      render: (row) => (
        <span dir="ltr">
          {row.difference > 0 ? "+" : ""}
          {formatNumber(Math.round(row.difference))}
        </span>
      ),
    },
  ];
  return (
    <Card className="min-w-0 p-5">
      <CardHeader title={t("accuracy.title")} subtitle={t("accuracy.subtitle")} className="p-0 pb-3" />
      {!data.available ? (
        <p className="text-body-sm text-on-surface-variant">{t("accuracy.notAvailable")}</p>
      ) : (
        <div className="flex flex-col gap-4">
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Fact term={t("accuracy.totalForecast")} value={whole(data.total_forecast)} />
            <Fact term={t("accuracy.totalRegistered")} value={count(data.total_registered)} />
            <Fact term={t("accuracy.error")} value={percent(data.weighted_error)} />
            <Fact
              term={t("accuracy.bias")}
              value={<span dir="ltr">{percent(data.bias)}</span>}
            />
            <Fact term={t("accuracy.inRange")} value={percent(data.within_range_share)} />
          </dl>
          <p className="text-body-sm text-on-surface-variant">{t("accuracy.note")}</p>
          <DataTable
            columns={columns}
            rows={largest}
            getRowId={(row) => row.course_id}
            minWidth={420}
            caption={t("accuracy.largest")}
          />
        </div>
      )}
    </Card>
  );
}
