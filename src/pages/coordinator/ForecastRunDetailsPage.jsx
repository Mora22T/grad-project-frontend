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
import { listForecastRuns, listRunCourses, listRunPools } from "@/services/api/coordinator/forecastRuns";
import { formatDate, formatNumber } from "@/utils/format";
import { ForecastState } from "./ForecastControls";
import {
  allPages,
  bylawTotals,
  BYLAW_CODES,
  COMPONENTS,
  downloadForecastCsv,
  forecastUrl,
} from "./forecastData";
import { termName } from "./forecastLabels";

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
  value == null ? "—" : formatNumber(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const count = (value) => (value == null ? "—" : formatNumber(value));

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
          <dl className="grid gap-3 text-body-sm sm:grid-cols-4">
            <Fact term={t("facts.target")} value={termName(label, run)} />
            <Fact
              term={t("facts.cutoff")}
              value={termName(label, {
                term_type: run.cutoff_term_type,
                academic_year: run.cutoff_academic_year,
              })}
            />
            <Fact term={t("facts.started")} value={formatDate(run.started_at, "datetime")} />
            <Fact term={t("facts.method")} value={run.method_label ?? "—"} />
          </dl>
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
                    row.predicted_headcount,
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
        minWidth={760}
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
