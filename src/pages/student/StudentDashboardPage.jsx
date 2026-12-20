import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardFooter,
  CardHeader,
  EmptyState,
  ErrorState,
  Icon,
  PageHeader,
  ProgressBar,
  Skeleton,
  StatCard,
} from "@/components/ui";
import { PATHS } from "@/routes/paths";
import { studentApi } from "@/services/api/student/student";
import { formatDate, formatNumber } from "@/utils/format";

// Display tones for API enum values. Presentation only: the values come from the backend.
const ELIGIBILITY_TONE = { eligible: "success", unresolved: "warning", not_eligible: "danger" };
const PLAN_STATUS_TONE = { behind: "warning", this_term: "info", later: "neutral" };
const DECISION_TONE = {
  open: "success",
  not_open: "danger",
  not_decided: "warning",
  not_forecast: "neutral",
};

const offeringPath = (courseId) =>
  PATHS.student.offeringDetails.replace(":courseId", String(courseId));

function EnumBadge({ t, group, value, tones }) {
  if (!value) return <span className="text-on-surface-variant">—</span>;
  return (
    <Badge tone={tones[value] ?? "neutral"} dot>
      {t(`${group}.${value}`, { defaultValue: value })}
    </Badge>
  );
}

function Token({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-label-sm font-medium text-on-surface-variant">{label}</dt>
      <dd className="mt-1 font-medium text-on-surface">{children}</dd>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex w-full flex-col gap-6" aria-busy="true">
      <div className="space-y-2">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-9 w-64" />
      </div>
      <Skeleton className="h-16 w-full rounded-xl" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-36 rounded-xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Skeleton className="h-72 rounded-xl lg:col-span-7" />
        <Skeleton className="h-72 rounded-xl lg:col-span-5" />
      </div>
      <Skeleton className="h-72 rounded-xl" />
    </div>
  );
}

export default function StudentDashboardPage() {
  const { t } = useTranslation(["studentDashboard", "common"]);

  const dashboardQuery = useQuery({
    queryKey: ["student", "dashboard"],
    queryFn: studentApi.dashboard,
  });
  const academicQuery = useQuery({
    queryKey: ["student", "academic-data"],
    queryFn: studentApi.academicData,
  });

  const termLabel = (term) => {
    if (!term?.term_type) return "—";
    return [t(`terms.${term.term_type}`, { defaultValue: term.term_type }), term.academic_year]
      .filter((part) => part != null)
      .join(" ");
  };

  if (dashboardQuery.isError || academicQuery.isError) {
    return (
      <ErrorState
        error={dashboardQuery.error ?? academicQuery.error}
        onRetry={() => {
          if (dashboardQuery.isError) dashboardQuery.refetch();
          if (academicQuery.isError) academicQuery.refetch();
        }}
        title={t("error.title")}
        description={t("error.description")}
      />
    );
  }

  const data = dashboardQuery.data;
  const academic = academicQuery.data;
  if (!data || !academic) return <DashboardSkeleton />;

  const profile = data.profile ?? {};
  const summary = data.summary ?? {};
  const position = data.planning_position;
  const creditLimit = data.credit_limit;
  const counts = data.remaining_counts;
  const decisions = data.decision_counts;
  const hasTemplate = Boolean(data.has_template);
  const expected = data.expected_this_term ?? [];
  const awaiting = academic.in_progress ?? [];
  const advisorName = academic.profile?.advisor_name ?? null;
  const planningTerm = termLabel(data.planning_term);
  const progress = summary.progress_percent == null ? null : Number(summary.progress_percent);
  const studentLabel = profile.full_name ?? profile.university_id ?? "—";
  const standingLabel = summary.standing
    ? t(`standing.${summary.standing}`, { defaultValue: summary.standing })
    : "—";
  const enumLabel = (group, value) =>
    value ? t(`${group}.${value}`, { defaultValue: value }) : "—";
  // With no plan sheet the API sends zeros; show "—" so they do not read as real counts.
  const planCount = (value) => (hasTemplate ? formatNumber(value) : "—");

  return (
    <div className="flex w-full min-w-0 flex-col gap-6">
      <PageHeader
        eyebrow={[t("header.breadcrumb"), profile.program_name ?? "—"]}
        title={t("header.title")}
        description={
          <>
            {t("header.signedInAs")} <bdi className="font-mono font-medium">{studentLabel}</bdi>
          </>
        }
        meta={
          <>
            <Badge tone="outline" icon="event">
              {t("header.planningTerm", { term: planningTerm })}
            </Badge>
            {position && (
              <Badge tone="outline">
                {t("header.position", {
                  year: formatNumber(position.study_year),
                  term: enumLabel("terms", position.term_type),
                  ordinal: formatNumber(position.ordinal),
                })}
              </Badge>
            )}
          </>
        }
        actions={
          <>
            <Button as={Link} variant="secondary" icon="menu_book" to={PATHS.student.myCourses}>
              {t("links.myCourses")}
            </Button>
            <Button as={Link} variant="secondary" icon="school" to={PATHS.student.customPlan}>
              {t("links.expectedGraduation")}
            </Button>
            <Button as={Link} icon="calendar_month" to={PATHS.student.expectedOfferings}>
              {t("links.expectedOfferings")}
            </Button>
          </>
        }
      />

      {/* Forecast status for the planning term */}
      {data.run ? (
        <Card className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary-fixed text-on-primary-fixed">
              <Icon name="monitoring" size={20} />
            </span>
            <div>
              <p className="text-label-md font-medium text-on-surface">
                {t("forecast.title", { term: planningTerm })}
              </p>
              <p className="mt-0.5 text-body-sm text-on-surface-variant">
                {t("forecast.finished", { date: formatDate(data.run.finished_at, "datetime") })}
              </p>
            </div>
          </div>
          {decisions && (
            <div className="flex flex-wrap gap-2">
              {["open", "not_open", "not_decided"].map((key) => (
                <Badge key={key} tone={DECISION_TONE[key]} dot>
                  {t(`decision.${key}`)}: {formatNumber(decisions[key])}
                </Badge>
              ))}
            </div>
          )}
        </Card>
      ) : (
        <Alert tone="info" title={t("forecast.noneTitle")}>
          {t("forecast.noneBody", { term: planningTerm })}
        </Alert>
      )}

      {!hasTemplate && (
        <Alert tone="warning" title={t("noSheet.title")}>
          {t("noSheet.body")}
        </Alert>
      )}

      {/* KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon="grade"
          label={t("cards.cgpa.label")}
          value={summary.cgpa ?? "—"}
          hint={summary.cgpa == null ? t("cards.cgpa.none") : t("cards.cgpa.hint")}
        />
        <StatCard
          icon="school"
          label={t("cards.credits.label")}
          value={formatNumber(summary.credits_passed)}
          hint={t("cards.credits.of", { total: formatNumber(summary.graduation_credits) })}
          footer={
            <div className="w-full space-y-2">
              <ProgressBar value={progress ?? 0} label={t("cards.credits.label")} />
              <div className="flex justify-between gap-2 text-on-surface-variant">
                <span>
                  {progress == null
                    ? "—"
                    : formatNumber(progress / 100, { style: "percent", maximumFractionDigits: 1 })}
                </span>
                <span>
                  {t("cards.credits.remaining", {
                    count: summary.credits_remaining ?? 0,
                    value: formatNumber(summary.credits_remaining),
                  })}
                </span>
              </div>
            </div>
          }
        />
        <StatCard
          icon="verified_user"
          label={t("cards.standing.label")}
          value={standingLabel}
          hint={
            summary.standing_band
              ? t("cards.standing.band", {
                  min: formatNumber(summary.standing_band.min_credits_passed),
                })
              : null
          }
          footer={
            <>
              <span className="text-on-surface-variant">{t("cards.standing.unresolved")}</span>
              <strong>{formatNumber(summary.unresolved_count)}</strong>
            </>
          }
        />
        <StatCard
          icon="speed"
          label={t("cards.limit.label")}
          value={formatNumber(creditLimit?.max_credits)}
          hint={t("cards.limit.hint", { term: planningTerm })}
          badge={
            creditLimit?.graduating ? (
              <Badge tone="success">{t("cards.limit.graduating")}</Badge>
            ) : null
          }
          footer={
            creditLimit?.matched_row && (
              <>
                <span className="text-on-surface-variant">{t("cards.limit.rule")}</span>
                <strong>{enumLabel("population", creditLimit.matched_row.population)}</strong>
              </>
            )
          }
        />
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Identity and record */}
        <Card className="min-w-0 lg:col-span-7">
          <div className="flex items-center gap-4 border-b border-outline-variant/70 p-5">
            <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-primary-fixed text-on-primary-fixed">
              <Icon name="school" size={24} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <bdi className="font-mono text-headline-sm font-medium text-on-surface">
                  {studentLabel}
                </bdi>
                {summary.standing && <Badge tone="info">{standingLabel}</Badge>}
              </div>
              <p className="mt-0.5 text-body-sm text-on-surface-variant">
                {profile.program_name ?? "—"}
                {" · "}
                {profile.track_name ?? t("profile.noTrack")}
              </p>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-4">
            <Token label={t("profile.cohort")}>{profile.cohort_year ?? "—"}</Token>
            <Token label={t("profile.bylaw")}>{enumLabel("bylaws", profile.bylaw_code)}</Token>
            <Token label={t("profile.english")}>
              {enumLabel("englishPath", profile.english_path)}
            </Token>
            <Token label={t("profile.math")}>{enumLabel("mathPath", profile.math_path)}</Token>
          </dl>
          <div className="mx-5 mb-5 flex items-center gap-2 rounded-lg bg-surface-container-low p-3 text-body-sm">
            <Icon name="support_agent" size={18} className="text-primary" />
            <span className="text-on-surface-variant">{t("profile.advisor")}</span>
            <span className="font-medium text-on-surface">
              {advisorName ?? t("profile.noAdvisor")}
            </span>
          </div>
          <CardFooter>
            <span className="flex items-center gap-1.5">
              <Icon name="info" size={16} className="text-primary" />
              {t("profile.source")}
            </span>
            <Link
              to={PATHS.student.academicData}
              className="inline-flex items-center gap-0.5 font-medium text-primary hover:underline"
            >
              {t("links.academicData")}
              <Icon name="arrow_forward" size={14} className="rtl:-scale-x-100" />
            </Link>
          </CardFooter>
        </Card>

        {/* Remaining plan courses */}
        <Card className="min-w-0 lg:col-span-5">
          <CardHeader title={t("plan.title")} subtitle={t("plan.subtitle")} />
          {hasTemplate && counts ? (
            <dl className="grid grid-cols-2 gap-2 px-5 pb-5 sm:grid-cols-3">
              {[
                ["remaining", counts.remaining],
                ["remainingCredits", counts.remaining_credits],
                ["electiveSlots", counts.open_elective_slots],
                ["eligible", counts.eligible],
                ["unresolved", counts.unresolved],
                ["notEligible", counts.not_eligible],
                ["behind", counts.behind],
                ["thisTerm", counts.this_term],
                ["later", counts.later],
              ].map(([key, value]) => (
                <div key={key} className="rounded-lg bg-surface-container-low p-3">
                  <dt className="text-body-sm text-on-surface-variant">{t(`plan.${key}`)}</dt>
                  <dd className="font-serif text-headline-sm font-medium text-on-surface">
                    {planCount(value)}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <EmptyState
              icon="assignment_late"
              title={t("noSheet.title")}
              description={t("noSheet.short")}
              className="py-8"
            />
          )}
          <CardFooter>
            <span>{t("plan.footer")}</span>
            <Link
              to={PATHS.student.myCourses}
              className="inline-flex items-center gap-0.5 font-medium text-primary hover:underline"
            >
              {t("links.myCourses")}
              <Icon name="arrow_forward" size={14} className="rtl:-scale-x-100" />
            </Link>
          </CardFooter>
        </Card>
      </div>

      {/* Expected this term */}
      <Card className="min-w-0">
        <CardHeader
          title={t("expected.title", { term: planningTerm })}
          subtitle={t("expected.subtitle")}
          actions={
            <>
              {hasTemplate && (
                <Badge tone="info">
                  {t("expected.count", {
                    count: expected.length,
                    value: formatNumber(expected.length),
                  })}
                </Badge>
              )}
              <Button as={Link} variant="ghost" size="sm" to={PATHS.student.expectedOfferings}>
                {t("links.expectedOfferings")}
              </Button>
            </>
          }
        />
        {!hasTemplate ? (
          <EmptyState
            icon="assignment_late"
            title={t("noSheet.title")}
            description={t("noSheet.short")}
          />
        ) : expected.length === 0 ? (
          <EmptyState icon="event_busy" title={t("expected.empty")} />
        ) : (
          <div className="overflow-x-auto px-5 pb-5">
            <table className="w-full border-collapse text-start text-body-sm">
              <thead>
                <tr className="border-b border-outline-variant bg-surface-container text-label-sm font-medium text-on-surface-variant">
                  <th className="px-3 py-2.5 text-start">{t("expected.code")}</th>
                  <th className="px-3 py-2.5 text-start">{t("expected.courseTitle")}</th>
                  <th className="px-3 py-2.5 text-start">{t("expected.credits")}</th>
                  <th className="px-3 py-2.5 text-start">{t("expected.planTerm")}</th>
                  <th className="px-3 py-2.5 text-start">{t("expected.eligibility")}</th>
                  <th className="px-3 py-2.5 text-start">{t("expected.decision")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/70">
                {expected.map((item) => (
                  <tr
                    key={item.course_id}
                    className="transition-colors hover:bg-surface-container-low"
                  >
                    <td className="px-3 py-3 font-mono font-medium whitespace-nowrap">
                      <Link
                        to={offeringPath(item.course_id)}
                        className="text-primary hover:underline"
                      >
                        {item.code}
                      </Link>
                    </td>
                    <td className="px-3 py-3 font-medium text-on-surface">{item.title}</td>
                    <td className="px-3 py-3 font-mono">{formatNumber(item.credits)}</td>
                    <td className="px-3 py-3">
                      <div className="flex flex-col items-start gap-1">
                        <span className="text-on-surface-variant whitespace-nowrap">
                          {item.plan_study_year == null
                            ? "—"
                            : t("expected.planYear", {
                                year: formatNumber(item.plan_study_year),
                                term: enumLabel("terms", item.plan_term_type),
                              })}
                        </span>
                        <EnumBadge
                          t={t}
                          group="planStatus"
                          value={item.plan_status}
                          tones={PLAN_STATUS_TONE}
                        />
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <EnumBadge
                        t={t}
                        group="eligibility"
                        value={item.eligibility}
                        tones={ELIGIBILITY_TONE}
                      />
                    </td>
                    <td className="px-3 py-3">
                      <EnumBadge
                        t={t}
                        group="decision"
                        value={item.offering?.decision_status}
                        tones={DECISION_TONE}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Attempts awaiting grades */}
      <Card className="min-w-0">
        <CardHeader
          title={t("awaiting.title")}
          subtitle={t("awaiting.subtitle")}
          actions={
            <Badge tone={awaiting.length ? "warning" : "neutral"}>
              {formatNumber(awaiting.length)}
            </Badge>
          }
        />
        {awaiting.length === 0 ? (
          <EmptyState icon="task_alt" title={t("awaiting.empty")} className="py-8" />
        ) : (
          <div className="overflow-x-auto px-5 pb-5">
            <table className="w-full border-collapse text-start text-body-sm">
              <thead>
                <tr className="border-b border-outline-variant bg-surface-container text-label-sm font-medium text-on-surface-variant">
                  <th className="px-3 py-2.5 text-start">{t("expected.code")}</th>
                  <th className="px-3 py-2.5 text-start">{t("expected.courseTitle")}</th>
                  <th className="px-3 py-2.5 text-start">{t("expected.credits")}</th>
                  <th className="px-3 py-2.5 text-start">{t("awaiting.term")}</th>
                  <th className="px-3 py-2.5 text-start">{t("awaiting.status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/70">
                {awaiting.map((item, i) => (
                  <tr
                    key={`${item.course_id}-${i}`}
                    className="transition-colors hover:bg-surface-container-low"
                  >
                    <td className="px-3 py-3 font-mono font-medium text-primary whitespace-nowrap">
                      {item.code}
                    </td>
                    <td className="px-3 py-3 font-medium text-on-surface">{item.title}</td>
                    <td className="px-3 py-3 font-mono">{formatNumber(item.credits)}</td>
                    <td className="px-3 py-3 text-on-surface-variant">{termLabel(item.term)}</td>
                    <td className="px-3 py-3">
                      <Badge tone="warning" dot>
                        {t("awaiting.pending")}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Quick links */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          ["academicData", PATHS.student.academicData, "school"],
          ["myCourses", PATHS.student.myCourses, "menu_book"],
          ["expectedOfferings", PATHS.student.expectedOfferings, "calendar_month"],
        ].map(([key, to, icon]) => (
          <Link
            key={key}
            to={to}
            className="lift group flex flex-col gap-3 rounded-xl border border-outline-variant/70 bg-surface-container-lowest p-4 hover:border-primary/50 hover:bg-surface-container-low"
          >
            <div className="flex items-center justify-between">
              <span className="grid size-10 place-items-center rounded-lg bg-surface-container text-primary transition-colors group-hover:bg-primary group-hover:text-on-primary">
                <Icon name={icon} size={20} />
              </span>
              <Icon
                name="arrow_forward"
                size={16}
                className="text-outline transition-colors group-hover:text-primary rtl:-scale-x-100"
              />
            </div>
            <div>
              <p className="text-label-md font-medium text-on-surface group-hover:text-primary">
                {t(`links.${key}`)}
              </p>
              <p className="mt-1 text-body-sm text-on-surface-variant">{t(`links.${key}Desc`)}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
