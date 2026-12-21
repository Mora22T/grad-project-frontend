import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { generatePath, Link, useNavigate, useParams } from "react-router";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  Field,
  Select,
  PageHeader,
  StatCard,
} from "@/components/ui";
import { PATHS } from "@/routes/paths";
import { getRunCourse, listRunCourses } from "@/services/api/coordinator/forecastRuns";
import { formatNumber } from "@/utils/format";
import { ForecastState, RunFields } from "./ForecastControls";
import { courseMark, termName } from "./forecastLabels";
import {
  allPages,
  COMPONENTS,
  downloadForecastCsv,
  forecastUrl,
  useForecastContext,
} from "./forecastData";

export default function CourseForecastDetailsPage() {
  const { t } = useTranslation("courseForecastDetails");
  const { courseId } = useParams();
  const navigate = useNavigate();
  const context = useForecastContext();
  const { run, runId, termId } = context;
  const query = useQuery({
    queryKey: ["coordinator", "course", runId, courseId],
    enabled: run?.status === "completed",
    queryFn: () => getRunCourse(runId, courseId),
  });
  const courses = useQuery({
    queryKey: ["coordinator", "courses", runId],
    enabled: run?.status === "completed",
    queryFn: () => allPages((page) => listRunCourses(runId, page)),
  });
  const back = (
    <Button as={Link} to={PATHS.coordinator.dashboard} variant="ghost" icon="arrow_back">
      {t("dashboard")}
    </Button>
  );
  const controls = (
    <Card className="space-y-3 p-4">
      <RunFields context={context} />
      {courses.isError ? (
        <ForecastState error={courses.error} retry={courses.refetch} />
      ) : (
        courses.isSuccess && (
          <Field label={t("course")}>
            {(props) => (
              <Select
                {...props}
                value={courseId}
                options={[
                  ...(!courses.data.some((row) => String(row.course_id) === courseId)
                    ? [{ value: courseId, label: t("courseNotFound"), disabled: true }]
                    : []),
                  ...courses.data.map((row) => ({
                    value: row.course_id,
                    label: `${row.course_code} · ${row.course_title}`,
                  })),
                ]}
                onChange={(event) =>
                  navigate(
                    forecastUrl(
                      generatePath(PATHS.coordinator.courseForecastDetails, {
                        courseId: event.target.value,
                      }),
                      { termId, runId },
                    ),
                  )
                }
              />
            )}
          </Field>
        )
      )}
    </Card>
  );
  const course = query.data;
  if (context.pending || context.error)
    return (
      <div className="space-y-4">
        {back}
        <ForecastState {...context} />
      </div>
    );
  if (!run)
    return (
      <div className="space-y-4">
        {back}
        {controls}
        <ForecastState empty={context.requestedRun ? "runNotFound" : "noRun"} />
      </div>
    );
  if (run.status !== "completed")
    return (
      <div className="space-y-4">
        {back}
        {controls}
        <Alert
          tone={run.status === "failed" ? "danger" : "info"}
          title={t(`statuses.${run.status}`, { defaultValue: t("unknown") })}
        >
          {t(run.status === "failed" ? "runFailed" : "resultsPending")}
        </Alert>
      </div>
    );
  if (query.isPending || query.isError)
    return (
      <div className="space-y-4">
        {back}
        {controls}
        <ForecastState
          pending={query.isPending}
          error={query.error?.status === 404 ? undefined : query.error}
          empty="courseNotFound"
          retry={query.refetch}
        />
      </div>
    );

  const evidence = course.by_rule ?? [];
  const reasons = course.unresolved_reasons ?? [];
  const name = course.course ?? {};
  const reasonLabel = (reason) => t(`reasons.${reason}`, { defaultValue: t("unknown") });
  const ruleColumns = [
    { key: "rule", header: t("rules"), render: (row) => formatNumber(row.rule_number) },
    { key: "lines", header: t("evidenceLines"), render: (row) => formatNumber(row.line_count) },
    {
      key: "trimmed",
      header: t("trimmed"),
      render: (row) => formatNumber(row.trimmed_by_cap_count),
    },
  ];
  const reasonColumns = [
    { key: "reason", header: t("reason"), render: (row) => reasonLabel(row.unresolved_reason) },
    { key: "lines", header: t("evidenceLines"), render: (row) => formatNumber(row.line_count) },
  ];
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div>{back}</div>
      <PageHeader
        title={t("courseDetails", { code: name.code ?? courseId })}
        description={name.title}
        meta={
          <div className="flex flex-wrap gap-2">
            <Badge tone="outline">{termName(t, run)}</Badge>
            <Badge tone="outline">
              {t(`bylaws.${name.bylaw_code}`, { defaultValue: t("unknown") })}
            </Badge>
            <Badge tone={course.is_incomplete ? "warning" : "success"}>
              {t(course.is_incomplete ? "incomplete" : "complete")}
            </Badge>
          </div>
        }
        actions={
          <Button
            variant="secondary"
            icon="download"
            disabled={!evidence.length && !reasons.length}
            onClick={() =>
              downloadForecastCsv("course-forecast-evidence", [
                [t("rules"), t("evidenceLines"), t("trimmed")],
                ...evidence.map((row) => [
                  row.rule_number,
                  row.line_count,
                  row.trimmed_by_cap_count,
                ]),
                [],
                [t("reason"), t("evidenceLines")],
                ...reasons.map((row) => [reasonLabel(row.unresolved_reason), row.line_count]),
              ])
            }
          >
            {t("export")}
          </Button>
        }
      />
      {controls}
      <Alert tone="info">{t("synthetic")}</Alert>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t("headcount")}
          value={formatNumber(course.predicted_headcount, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}
          hint={t(`methods.${course.method}`, { defaultValue: t("unknown") })}
        />
        <StatCard
          label={t("evidenceLines")}
          value={formatNumber(
            course.line_count_total ?? evidence.reduce((total, row) => total + row.line_count, 0),
          )}
        />
        <StatCard
          label={t("trimmed")}
          value={formatNumber(
            course.trimmed_by_cap_total ??
              evidence.reduce((total, row) => total + row.trimmed_by_cap_count, 0),
          )}
        />
        <StatCard label={t("unresolved")} value={formatNumber(course.unresolved_pair_count)} />
        {course.headcount_low != null && course.headcount_high != null && (
          <StatCard
            label={t("range")}
            value={`${formatNumber(Math.round(course.headcount_low))} – ${formatNumber(Math.round(course.headcount_high))}`}
            hint={t("rangeHint")}
          />
        )}
        {course.sized_on != null && (
          <StatCard
            label={t("p80")}
            value={formatNumber(Math.round(course.sized_on))}
            hint={t("p80Hint", { level: t(`levels.${course.sizing_level}`) })}
          />
        )}
      </div>
      {courseMark(course.source_reference) === "estimate" && <Alert tone="info">{t("markEstimate")}</Alert>}
      {courseMark(course.source_reference) === "low" && <Alert tone="warning">{t("markLow")}</Alert>}
      <SourcesCard source={course.demand_by_source} total={Number(course.predicted_headcount)} t={t} />
      <Card className="min-w-0">
        <CardHeader title={t("ruleEvidence")} subtitle={course.source_reference} />
        <DataTable
          columns={ruleColumns}
          rows={evidence}
          getRowId={(row) => row.rule_number}
          minWidth={440}
          caption={t("ruleEvidence")}
          empty={t("noEvidence")}
        />
      </Card>
      <Card className="min-w-0">
        <CardHeader title={t("unresolvedReasons")} />
        <DataTable
          columns={reasonColumns}
          rows={reasons}
          getRowId={(row) => row.unresolved_reason}
          minWidth={380}
          caption={t("unresolvedReasons")}
          empty={t("noReasons")}
        />
        <div className="flex flex-wrap gap-2 p-4">
          {[
            "null_cap_student_count",
            "first_year_undefined_student_count",
            "cap_flag_unknown_student_count",
          ].map((key) => (
            <Badge key={key} tone={course[key] > 0 ? "warning" : "neutral"}>
              {t(`gaps.${key}`)} · {formatNumber(course[key])}
            </Badge>
          ))}
        </div>
      </Card>
      <Card className="min-w-0">
        <CardHeader
          title={t("implied")}
          subtitle={
            course.sized_on != null
              ? t("sizedOn", { count: Math.round(course.sized_on), level: t(`levels.${course.sizing_level}`) })
              : undefined
          }
        />
        <div className="grid gap-3 p-4 sm:grid-cols-3">
          {COMPONENTS.map((type) => (
            <div key={type} className="rounded-lg bg-surface-container-low p-4">
              <span className="text-body-sm">{t(`components.${type}`)}</span>
              <strong className="block text-headline-sm">
                {formatNumber(course[`implied_${type}_sections`])}
              </strong>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

const SOURCE_ORDER = [
  "on_plan",
  "behind",
  "ahead",
  "retake",
  "grade_improvement",
  "outside_prerequisites",
  "above_cap_exceptions",
  "after_wp",
  "elective_box",
  "other_courses",
  "new_intake",
  "coordinator_estimate",
];

// Seats of the forecast by kind of student (stored with each prediction run; null for the older rules runs).
function SourcesCard({ source, total, t }) {
  if (!source) return null;
  const rows = SOURCE_ORDER.map((key) => ({ key, seats: Number(source[key] ?? 0) }))
    .concat(Object.keys(source).filter((key) => !SOURCE_ORDER.includes(key)).map((key) => ({ key, seats: Number(source[key]) })))
    .filter((row) => row.seats >= 0.05)
    .sort((a, b) => b.seats - a.seats);
  const columns = [
    { key: "source", header: t("sources.source"), render: (row) => t(`sources.labels.${row.key}`, { defaultValue: row.key }) },
    {
      key: "seats",
      header: t("sources.seats"),
      align: "end",
      render: (row) => formatNumber(row.seats, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    },
    {
      key: "share",
      header: t("sources.share"),
      align: "end",
      render: (row) => (total > 0 ? `${formatNumber((100 * row.seats) / total, { maximumFractionDigits: 0 })}%` : "—"),
    },
  ];
  return (
    <Card className="min-w-0">
      <CardHeader title={t("sources.title")} subtitle={t("sources.subtitle")} />
      <DataTable
        columns={columns}
        rows={rows}
        getRowId={(row) => row.key}
        minWidth={420}
        caption={t("sources.title")}
        empty={t("sources.empty")}
      />
    </Card>
  );
}
