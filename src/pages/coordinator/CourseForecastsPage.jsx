import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  Dialog,
  Field,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  StatCard,
} from "@/components/ui";
import { listRunCourses } from "@/services/api/coordinator/forecastRuns";
import { formatNumber, formatWhole } from "@/utils/format";
import { ForecastState, RunFields } from "./ForecastControls";
import {
  allPages,
  bylawTotals,
  BYLAW_CODES,
  COMPONENTS,
  downloadForecastCsv,
  useForecastContext,
  previousYearCells,
  roundSeats,
} from "./forecastData";
import { PageTabs } from "./PageTabs";
import { FORECAST_TABS } from "./pageTabItems";

const PAGE_SIZE = 10;
const formatHeadcount = (value) =>
  formatWhole(value);
const GAPS = [
  "unresolved_pair_count",
  "null_cap_student_count",
  "first_year_undefined_student_count",
  "cap_flag_unknown_student_count",
];
export default function CourseForecastsPage() {
  const { t } = useTranslation("courseForecasts");
  const context = useForecastContext();
  const { run, runId, termId, courseId } = context;
  const complete = run?.status === "completed";
  const rows = useQuery({
    queryKey: ["coordinator", "courses", runId],
    enabled: complete,
    queryFn: () => allPages((page) => listRunCourses(runId, page)),
  });
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageTabs label="forecastTabs" items={FORECAST_TABS} />
      <PageHeader title={t("courseForecasts")} description={t("courseForecastsIntro")} />
      <Card className="p-4">
        <RunFields context={context} />
      </Card>
      <Alert tone="info">{t("synthetic")}</Alert>
      {context.pending || context.error ? (
        <ForecastState {...context} />
      ) : !run ? (
        <ForecastState empty={context.requestedRun ? "runNotFound" : "noRun"} />
      ) : !complete ? (
        <Alert tone={run.status === "failed" ? "danger" : "info"}>
          {t(run.status === "failed" ? "runFailed" : "resultsPending")}
        </Alert>
      ) : rows.isPending || rows.isError ? (
        <ForecastState pending={rows.isPending} error={rows.error} retry={rows.refetch} />
      ) : (
        <MatrixResults
          key={runId}
          rows={rows.data}
          courseId={courseId}
          selectCourse={(id) => context.setContext({ termId, runId, ...(id && { courseId: id }) })}
        />
      )}
    </div>
  );
}

function MatrixResults({ rows, courseId, selectCourse }) {
  const { t } = useTranslation("courseForecasts");
  const [search, setSearch] = useState("");
  const [bylaw, setBylaw] = useState("");
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);
  const filtered = rows.filter(
    (row) =>
      `${row.course_code} ${row.course_title}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()) &&
      (!bylaw || row.bylaw_code === bylaw) &&
      (!filter || row.method === filter),
  );
  const selected = courseId ? rows.find((row) => String(row.course_id) === courseId) : null;

  const currentPage = Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
  const bylawName = (code) => t(`bylaws.${code}`, { defaultValue: t("unknown") });
  const count = (row, type) => row[`implied_${type}_sections`];
  const columns = [
    {
      key: "course",
      header: t("course"),
      render: (row) => (
        <Button
          variant="ghost"
          className="h-auto whitespace-normal text-start"
          onClick={() => selectCourse(row.course_id)}
        >
          <span>
            <bdi>{row.course_code}</bdi>
            <span className="block text-on-surface-variant">{row.course_title}</span>
          </span>
        </Button>
      ),
    },
    {
      key: "bylaw",
      header: t("bylaw"),
      render: (row) => <Badge tone="outline">{bylawName(row.bylaw_code)}</Badge>,
    },
    {
      key: "headcount",
      header: t("headcount"),
      render: (row) => formatHeadcount(row.predicted_headcount),
    },
    {
      key: "range",
      header: t("range"),
      render: (row) =>
        row.headcount_low == null || row.headcount_high == null
          ? "—"
          : `${formatNumber(Math.round(Number(row.headcount_low)))} – ${formatNumber(Math.round(Number(row.headcount_high)))}`,
    },
    {
      key: "sizedOn",
      header: t("sizedOn"),
      render: (row) => (row.sized_on == null ? "—" : formatNumber(Math.round(Number(row.sized_on)))),
    },
    {
      key: "method",
      header: t("method"),
      render: (row) => t(`methods.${row.method}`, { defaultValue: t("unknown") }),
    },
    {
      key: "rules",
      header: t("rules"),
      render: (row) => row.rule_numbers?.map((n) => formatNumber(n)).join(" · ") || "—",
    },
    {
      key: "decision",
      header: t("decision"),
      render: (row) => (row.decision_status === "decided" ? <Badge>{t("decided")}</Badge> : "—"),
    },
    {
      key: "status",
      header: t("status"),
      render: (row) => (
        <Badge tone={row.is_incomplete ? "warning" : "success"}>
          {t(row.is_incomplete ? "incomplete" : "complete")}
        </Badge>
      ),
    },
  ];
  function exportRows() {
    downloadForecastCsv("course-forecasts", [
      [
        t("course"),
        t("bylaw"),
        t("headcount"),
        "Same term last year",
        "Registered last year",
        "Change on last year",
        "Change on last year (%)",
        ...COMPONENTS.map((type) => t(`components.${type}`)),
      ],
      ...filtered.map((row) => [
        row.course_code,
        bylawName(row.bylaw_code),
        roundSeats(row.predicted_headcount),
        ...previousYearCells(row),
        ...COMPONENTS.map((type) => count(row, type)),
      ]),
    ]);
  }
  return (
    <>
      {filtered.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {bylawTotals(filtered).map(({ bylaw: code, headcount }) => (
            <StatCard
              key={code}
              label={bylawName(code)}
              value={formatHeadcount(headcount)}
              hint={t("headcount")}
            />
          ))}
        </div>
      )}
      <Card className="min-w-0">
        <CardHeader
          title={t("forecastMatrix")}
          actions={
            <Button
              disabled={!filtered.length}
              variant="secondary"
              icon="download"
              onClick={exportRows}
            >
              {t("export")}
            </Button>
          }
        />
        <div className="grid items-end gap-3 p-4 sm:grid-cols-3">
          <SearchInput
            aria-label={t("search")}
            placeholder={t("search")}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
          <Field label={t("bylaw")}>
            {(props) => (
              <Select
                {...props}
                value={bylaw}
                onChange={(event) => {
                  setBylaw(event.target.value);
                  setPage(1);
                }}
                options={[
                  { value: "", label: t("allBylaws") },
                  ...BYLAW_CODES.map((value) => ({ value, label: bylawName(value) })),
                ]}
              />
            )}
          </Field>
          <Field label={t("method")}>
            {(props) => (
              <Select
                {...props}
                value={filter}
                onChange={(event) => {
                  setFilter(event.target.value);
                  setPage(1);
                }}
                options={[
                  { value: "", label: t("all") },
                  ...["rates", "simple_count"].map((value) => ({
                    value,
                    label: t(`methods.${value}`),
                  })),
                ]}
              />
            )}
          </Field>
        </div>
        <DataTable
          columns={columns}
          rows={filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)}
          getRowId={(row) => row.course_id}
          minWidth={700}
          caption={t("forecastMatrix")}
          empty={t("noMatching")}
        />
        <Pagination
          page={currentPage}
          pageSize={PAGE_SIZE}
          total={filtered.length}
          onPageChange={setPage}
        />
      </Card>
      {courseId && (
        <Dialog
          open
          size="lg"
          onClose={() => selectCourse()}
          title={
            selected ? t("courseDetails", { code: selected.course_code }) : t("courseNotFound")
          }
        >
          {selected && (
            <div className="space-y-4">
              <p>
                {selected.course_title} · {bylawName(selected.bylaw_code)}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <StatCard
                  label={t("headcount")}
                  value={formatHeadcount(selected.predicted_headcount)}
                />
                <StatCard label={t("method")} value={t(`methods.${selected.method}`)} />
              </div>
              <div className="flex flex-wrap gap-2">
                {COMPONENTS.map((type) => (
                  <Badge key={type} tone="outline">
                    {t(`components.${type}`)} · {formatNumber(count(selected, type))}
                  </Badge>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                {GAPS.filter((key) => selected[key] > 0).map((key) => (
                  <Badge key={key} tone="warning">
                    {t(`gaps.${key}`)} · {formatNumber(selected[key])}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </Dialog>
      )}
    </>
  );
}
