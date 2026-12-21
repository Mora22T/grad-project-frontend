import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { generatePath, Link } from "react-router";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  EmptyState,
  PageHeader,
  StatCard,
} from "@/components/ui";
import { PATHS } from "@/routes/paths";
import { listDataGaps } from "@/services/api/coordinator/dataGaps";
import { listRunCourses } from "@/services/api/coordinator/forecastRuns";
import { formatNumber, formatWhole } from "@/utils/format";
import { ForecastState, RunFields } from "./ForecastControls";
import { allPages, COMPONENTS, forecastUrl, useForecastContext } from "./forecastData";

const paths = PATHS.coordinator;
const TOP = 10;
const headcount = (value) =>
  formatWhole(value);

export default function CoordinatorDashboardPage() {
  const { t } = useTranslation("coordinatorDashboard");
  const context = useForecastContext();
  const { run, runId, termId } = context;
  const courses = useQuery({
    queryKey: ["coordinator", "courses", runId],
    enabled: run?.status === "completed",
    queryFn: () => allPages((page) => listRunCourses(runId, page)),
  });
  const gaps = useQuery({
    queryKey: ["coordinator", "data-gaps", { status: "open", page_size: 1 }],
    queryFn: () => listDataGaps({ status: "open", page_size: 1 }),
  });
  const route = { termId, runId };

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <>
            <Button as={Link} to={paths.forecastRuns} variant="secondary" icon="play_arrow">
              {t("actions.runs")}
            </Button>
            <Button as={Link} to={forecastUrl(paths.decisions, route)} icon="task_alt">
              {t("actions.decisions")}
            </Button>
          </>
        }
      />
      <Card className="p-4">
        <RunFields context={context} />
      </Card>

      {context.pending || context.error ? (
        <ForecastState {...context} />
      ) : !run ? (
        <EmptyState
          icon="search_off"
          title={t("noRun")}
          description={t("noRunBody")}
          action={
            <Button as={Link} to={paths.forecastRuns} icon="play_arrow">
              {t("actions.runs")}
            </Button>
          }
        />
      ) : courses.isPending || courses.isError ? (
        <ForecastState pending={courses.isPending} error={courses.error} retry={courses.refetch} />
      ) : (
        <Summary rows={courses.data} openGaps={gaps.data?.open_count} route={route} />
      )}
    </div>
  );
}

function Summary({ rows, openGaps, route }) {
  const { t } = useTranslation("coordinatorDashboard");
  const undecided = rows.filter((row) => row.decision_status !== "decided");
  // Only courses whose forecast looks off against last year need the coordinator's attention first (2026-12-21).
  const pending = undecided
    .filter((row) => row.needs_review)
    .sort((a, b) => Number(b.predicted_headcount) - Number(a.predicted_headcount));
  const top = [...rows]
    .sort((a, b) => Number(b.predicted_headcount) - Number(a.predicted_headcount))
    .slice(0, TOP)
    .filter((row) => Number(row.predicted_headcount) > 0);
  const max = Math.max(...top.map((row) => Number(row.predicted_headcount)), 0);
  const decisionPath = (row) => forecastUrl(paths.decisions, { ...route, courseId: row.course_id });

  const columns = [
    {
      key: "course",
      header: t("table.course"),
      render: (row) => (
        <div className="flex min-w-0 flex-col">
          <Link
            to={forecastUrl(
              generatePath(paths.courseForecastDetails, { courseId: row.course_id }),
              route,
            )}
            className="font-medium text-primary hover:underline"
          >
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
      key: "lastYear",
      header: t("table.lastYear"),
      align: "end",
      render: (row) => (row.previous_year_registered == null ? "—" : formatNumber(row.previous_year_registered)),
    },
    {
      key: "why",
      header: t("table.why"),
      render: (row) => (
        <div className="flex flex-col gap-1">
          {(row.review_reasons ?? []).map((reason) => (
            <Badge key={reason} tone="warning">
              {t(`table.reasons.${reason}`, { defaultValue: reason })}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      key: "sections",
      header: t("table.sections"),
      align: "end",
      render: (row) =>
        COMPONENTS.map((c) =>
          row[`implied_${c}_sections`] == null ? "—" : formatNumber(row[`implied_${c}_sections`]),
        ).join(" / "),
    },
    {
      key: "data",
      header: t("table.data"),
      render: (row) =>
        row.is_incomplete ? (
          <Badge tone="warning">{t("table.incomplete")}</Badge>
        ) : (
          <Badge tone="success">{t("table.complete")}</Badge>
        ),
    },
    {
      key: "action",
      header: t("table.action"),
      align: "end",
      render: (row) => (
        <Button as={Link} to={decisionPath(row)} variant="ghost" size="sm" iconEnd="arrow_forward">
          {t("table.decide")}
        </Button>
      ),
    },
  ];

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={t("stats.courses")}
          icon="menu_book"
          value={formatNumber(rows.length)}
          hint={t("stats.coursesHint")}
        />
        <StatCard
          label={t("stats.incomplete")}
          icon="warning"
          value={formatNumber(rows.filter((row) => row.is_incomplete).length)}
          hint={t("stats.incompleteHint")}
        />
        <StatCard
          label={t("stats.decisions")}
          icon="task_alt"
          value={`${formatNumber(rows.length - undecided.length)} / ${formatNumber(rows.length)}`}
          hint={t("stats.decisionsHint")}
        />
        <StatCard
          label={t("stats.gaps")}
          icon="report"
          value={openGaps == null ? "—" : formatNumber(openGaps)}
          hint={
            <Link to={paths.dataGaps} className="text-primary hover:underline">
              {t("stats.gapsHint")}
            </Link>
          }
        />
      </div>

      <Card className="p-5">
        <CardHeader title={t("chart.title")} subtitle={t("chart.subtitle")} className="p-0 pb-4" />
        {top.length ? (
          <ul className="flex flex-col gap-2">
            {top.map((row) => (
              <li
                key={row.course_id}
                className="grid grid-cols-[6rem_1fr_4.5rem] items-center gap-3 text-body-sm"
              >
                <span className="font-medium text-on-surface">{row.course_code}</span>
                <span
                  className="h-2.5 overflow-hidden rounded-full bg-surface-container-high"
                  aria-hidden="true"
                >
                  <span
                    className="block h-full rounded-full bg-primary"
                    style={{ width: `${max ? (Number(row.predicted_headcount) / max) * 100 : 0}%` }}
                  />
                </span>
                <span className="text-end tabular-nums">{headcount(row.predicted_headcount)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Alert tone="info">{t("chart.noDemand")}</Alert>
        )}
      </Card>

      <Card className="min-w-0">
        <CardHeader
          title={t("table.title")}
          subtitle={t("table.subtitle", { count: pending.length })}
        />
        <DataTable
          columns={columns}
          rows={pending.slice(0, TOP)}
          getRowId={(row) => row.offering_forecast_id}
          minWidth={900}
          caption={t("table.title")}
          empty={<EmptyState icon="task_alt" title={t("table.empty")} className="py-0" />}
        />
        {pending.length > TOP && (
          <div className="border-t border-outline-variant/70 p-3 text-end">
            <Button
              as={Link}
              to={forecastUrl(paths.decisions, route)}
              variant="ghost"
              size="sm"
              iconEnd="arrow_forward"
            >
              {t("table.all", { count: pending.length })}
            </Button>
          </div>
        )}
      </Card>
    </>
  );
}
