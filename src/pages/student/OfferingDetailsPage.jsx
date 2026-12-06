import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { generatePath, Link, useParams } from "react-router";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  DataTable,
  EmptyState,
  ErrorState,
  Icon,
  PageHeader,
  StatCard,
} from "@/components/ui";
import { PageLoader } from "@/components/common/PageLoader";
import { PATHS } from "@/routes/paths";
import { studentApi } from "@/services/api/student/student";
import { cn } from "@/utils/cn";
import { formatNumber } from "@/utils/format";

const COMPONENTS = ["lecture", "tutorial", "lab"];
const TONES = {
  open: "success",
  not_open: "danger",
  not_decided: "warning",
  not_forecast: "neutral",
  passed: "info",
  eligible: "success",
  not_eligible: "danger",
  unresolved: "warning",
  behind: "warning",
  this_term: "info",
  later: "neutral",
};
// A check result from the server: true met, false not met, null not settled yet.
const CHECK = {
  true: { icon: "check_circle", tone: "success", text: "text-success" },
  false: { icon: "cancel", tone: "danger", text: "text-error" },
  null: { icon: "help", tone: "warning", text: "text-warning" },
};

function label(t, group, value) {
  return value == null ? "—" : t(`${group}.${value}`, { defaultValue: "—" });
}

function termLabel(t, term) {
  if (!term?.term_type || term.academic_year == null) return "—";
  return t("termLabel", {
    season: label(t, "terms", term.term_type),
    year: formatNumber(term.academic_year, { useGrouping: false }),
  });
}

function planPosition(t, year, termType) {
  if (year == null || !termType) return "—";
  return t("planPosition", { year: formatNumber(year), term: label(t, "terms", termType) });
}

const yesNo = (t, value) => (value == null ? "—" : value ? t("yes") : t("no"));

function Status({ group, value }) {
  const { t } = useTranslation("studentExpectedOfferings");
  if (value == null) return "—";
  return (
    <Badge dot tone={TONES[value] ?? "neutral"}>
      {label(t, group, value)}
    </Badge>
  );
}

function Facts({ items }) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {items.map(([term, value]) => (
        <div key={term} className="min-w-0 rounded-lg bg-surface-container-low p-3">
          <dt className="text-body-sm text-on-surface-variant">{term}</dt>
          <dd className="mt-1 font-medium [overflow-wrap:anywhere]">{value ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function OfferingDetailsPage() {
  const { t } = useTranslation("studentExpectedOfferings");
  const { courseId } = useParams();
  const query = useQuery({
    queryKey: ["student", "expected-offering", courseId],
    queryFn: () => studentApi.expectedOffering(courseId),
    enabled: Boolean(courseId),
  });
  const back = (
    <div>
      <Button as={Link} icon="arrow_back" variant="ghost" to={PATHS.student.expectedOfferings}>
        {t("detail.back")}
      </Button>
    </div>
  );

  if (query.isPending) return <PageLoader />;
  if (query.isError) {
    return (
      <div className="flex min-w-0 flex-col gap-6">
        {back}
        <PageHeader title={t("detail.loading")} />
        <Card>
          {query.error?.status === 404 ? (
            <EmptyState icon="search_off" title={t("detail.notFound")} />
          ) : (
            <ErrorState error={query.error} onRetry={() => query.refetch()} />
          )}
        </Card>
      </div>
    );
  }

  const data = query.data;
  const { course, offering, run, plan } = data;
  const components = data.components ?? [];
  const groups = data.requisite_groups ?? [];
  const blockedBy = data.blocked_by ?? [];
  const reasons = data.reasons ?? [];
  const samePlan = data.same_plan_term_courses ?? [];
  const history = data.offering_history ?? [];
  const componentOf = (type) => components.find((row) => row.component_type === type);
  const hours = (row) =>
    t("detail.hours", {
      component: label(t, "components", row.component_type),
      count: formatNumber(row.weekly_contact_hours),
    });

  const reasonDetail = (reason) => {
    switch (reason.code) {
      case "on_my_plan":
        return plan
          ? planPosition(t, plan.plan_study_year, plan.plan_term_type)
          : t("detail.notOnPlan");
      case "requisites":
        return label(t, "eligibility", reason.detail);
      case "plan_term":
        return label(t, "planStatus", reason.detail);
      case "decision":
        return label(t, "decision", reason.detail);
      default:
        return reason.detail ?? "—";
    }
  };

  const requirementText = (req) => {
    switch (req.requisite_type) {
      case "course":
        return <bdi className="font-medium">{req.required_course_code ?? "—"}</bdi>;
      case "standing":
        return t("detail.req.standing", { level: label(t, "detail.standing", req.standing_level) });
      case "credits":
        return t("detail.req.credits", { count: formatNumber(req.min_credits_passed) });
      case "placement":
        return t("detail.req.placement", { code: req.placement_code ?? "—" });
      default:
        return "—";
    }
  };

  const sectionColumns = [
    {
      key: "component",
      header: t("detail.component"),
      render: (row) => (
        <>
          {label(t, "components", row.component_type)}
          {row.lab_kind && (
            <small className="block text-on-surface-variant">
              {t(`labKinds.${row.lab_kind}`, { defaultValue: row.lab_kind })}
            </small>
          )}
        </>
      ),
    },
    {
      key: "hours",
      header: t("detail.weeklyHours"),
      align: "end",
      render: (row) => formatNumber(row.weekly_contact_hours),
    },
    {
      key: "open",
      header: t("detail.openFlag"),
      render: (row) => {
        const flag = offering?.[`${row.component_type}_open`];
        return (
          <Status
            group="decision"
            value={flag == null ? "not_decided" : flag ? "open" : "not_open"}
          />
        );
      },
    },
  ];
  const sortedComponents = COMPONENTS.map(componentOf).filter(Boolean);

  const samePlanColumns = [
    {
      key: "course",
      header: t("table.course"),
      render: (row) => (
        <>
          <Link
            className="font-medium text-primary hover:underline"
            to={generatePath(PATHS.student.offeringDetails, { courseId: String(row.course_id) })}
          >
            <bdi>{row.code}</bdi>
          </Link>
          <span className="block text-body-sm text-on-surface-variant">{row.title}</span>
        </>
      ),
    },
    {
      key: "eligibility",
      header: t("table.eligibility"),
      render: (row) => <Status group="eligibility" value={row.eligibility} />,
    },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {back}
      <PageHeader
        eyebrow={[t("eyebrow.offerings"), termLabel(t, data.term)]}
        title={t("detail.title", { code: course.code })}
        description={course.title}
        meta={
          <>
            <Status group="decision" value={offering?.decision_status} />
            <Status group="eligibility" value={data.eligibility} />
            {data.expected_for_me && (
              <Badge tone="success" icon="event_available">
                {t("table.expected")}
              </Badge>
            )}
          </>
        }
      />

      {!run && <Alert tone="info">{t("run.none")}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          icon="school"
          label={t("detail.credits")}
          value={formatNumber(course.credits)}
          hint={t("detail.creditsValue", { count: formatNumber(course.credits) })}
        />
        <StatCard
          icon="co_present"
          label={t("detail.format")}
          value={sortedComponents[0] ? hours(sortedComponents[0]) : "—"}
          hint={
            sortedComponents.length > 1
              ? sortedComponents.slice(1).map(hours).join(" · ")
              : sortedComponents.length === 0 && t("detail.noComponents")
          }
        />
        <StatCard
          icon="calendar_month"
          label={t("detail.targetTerm")}
          value={termLabel(t, data.term)}
        />
      </div>

      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card className="min-w-0">
            <CardHeader title={t("detail.whyTitle")} subtitle={t("detail.whySubtitle")} />
            <CardBody className="flex flex-col gap-4">
              <Alert tone={data.expected_for_me ? "success" : "info"}>
                {data.expected_for_me ? t("detail.expectedYes") : t("detail.expectedNo")}
              </Alert>
              <ul className="flex flex-col gap-2">
                {reasons.map((reason) => {
                  const check = CHECK[String(reason.ok)] ?? CHECK.null;
                  return (
                    <li
                      key={reason.code}
                      className="flex items-start gap-3 rounded-lg border border-outline-variant/60 p-3"
                    >
                      <Icon name={check.icon} size={22} className={cn("shrink-0", check.text)} />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-on-surface">
                          {t(`detail.reasons.${reason.code}`, { defaultValue: reason.code })}
                        </p>
                        <p className="text-body-sm text-on-surface-variant">
                          {reasonDetail(reason)}
                        </p>
                      </div>
                      <Badge tone={check.tone}>{t(`detail.check.${String(reason.ok)}`)}</Badge>
                    </li>
                  );
                })}
              </ul>
            </CardBody>
          </Card>

          <Card className="min-w-0">
            <CardHeader
              title={t("detail.requisitesTitle")}
              subtitle={groups.length > 0 && t("detail.requisitesSubtitle")}
            />
            <CardBody className="flex flex-col gap-3">
              {blockedBy.length > 0 && (
                <p className="flex flex-wrap items-center gap-2 text-body-sm">
                  <span className="text-on-surface-variant">{t("detail.blockedBy")}</span>
                  {blockedBy.map((row) => (
                    <Badge key={row.course_id ?? row.code} tone="danger">
                      <bdi>{row.code}</bdi>
                    </Badge>
                  ))}
                </p>
              )}
              {groups.length === 0 ? (
                <p className="text-body-md text-on-surface-variant">{t("detail.noRequisites")}</p>
              ) : (
                groups.map((group) => (
                  <section
                    key={group.group_number}
                    aria-label={t("detail.group", { number: formatNumber(group.group_number) })}
                    className="rounded-lg bg-surface-container-low p-3"
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-medium text-on-surface">
                        {t("detail.group", { number: formatNumber(group.group_number) })}
                      </h3>
                      <Badge dot tone={CHECK[String(group.satisfied)]?.tone ?? "warning"}>
                        {group.satisfied == null
                          ? t("detail.groupUnresolved")
                          : group.satisfied
                            ? t("detail.groupSatisfied")
                            : t("detail.groupNotSatisfied")}
                      </Badge>
                    </div>
                    <ul className="flex flex-col gap-2">
                      {group.requirements.map((req, index) => {
                        const check = CHECK[String(req.met)] ?? CHECK.null;
                        return (
                          <li
                            key={req.requisite_id ?? index}
                            className="flex items-start gap-2 text-body-md"
                          >
                            <Icon
                              name={check.icon}
                              size={18}
                              className={cn("mt-0.5 shrink-0", check.text)}
                            />
                            <div className="min-w-0">
                              <span>{requirementText(req)}</span>
                              {req.source_reference && (
                                <small className="block text-on-surface-variant">
                                  {req.source_reference}
                                </small>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))
              )}
            </CardBody>
          </Card>

          <Card className="min-w-0">
            <CardHeader title={t("detail.sectionsTitle")} subtitle={t("detail.sectionsSubtitle")} />
            <DataTable
              columns={sectionColumns}
              rows={sortedComponents}
              getRowId={(row) => row.component_type}
              minWidth={520}
              caption={t("detail.sectionsTitle")}
              empty={t("detail.noComponents")}
            />
          </Card>

          <Card className="min-w-0">
            <CardHeader title={t("detail.samePlanTitle")} subtitle={t("detail.samePlanSubtitle")} />
            <DataTable
              columns={samePlanColumns}
              rows={samePlan}
              getRowId={(row) => row.course_id}
              minWidth={480}
              caption={t("detail.samePlanTitle")}
              empty={t("detail.noSamePlan")}
            />
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardHeader title={t("detail.planTitle")} />
            <CardBody>
              <Facts
                items={[
                  [
                    t("detail.planSlot"),
                    plan
                      ? planPosition(t, plan.plan_study_year, plan.plan_term_type)
                      : t("detail.notOnPlan"),
                  ],
                  [
                    t("detail.planStatus"),
                    plan?.plan_status ? (
                      <Status group="planStatus" value={plan.plan_status} />
                    ) : (
                      "—"
                    ),
                  ],
                  [
                    t("detail.planningPosition"),
                    planPosition(
                      t,
                      data.planning_position?.study_year,
                      data.planning_position?.term_type,
                    ),
                  ],
                  [t("detail.attempts"), formatNumber(plan?.attempts)],
                  [
                    t("detail.lastAttempt"),
                    plan?.last_attempt
                      ? t("detail.lastAttemptValue", {
                          term: termLabel(t, plan.last_attempt),
                          state: label(t, "detail.attemptStates", plan.last_attempt.attempt_state),
                        })
                      : "—",
                  ],
                ]}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title={t("detail.historyTitle")} subtitle={t("detail.historySubtitle")} />
            <CardBody>
              {history.length === 0 ? (
                <p className="text-body-md text-on-surface-variant">{t("detail.noHistory")}</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {history.map((row) => (
                    <li
                      key={row.term?.id ?? termLabel(t, row.term)}
                      className="flex items-center justify-between gap-3"
                    >
                      <span>{termLabel(t, row.term)}</span>
                      <Badge dot tone={row.had_enrollments ? "success" : "neutral"}>
                        {row.had_enrollments
                          ? t("detail.hadEnrollments")
                          : t("detail.noEnrollments")}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title={t("detail.courseTitle")} />
            <CardBody>
              <Facts
                items={[
                  [t("detail.countsTowardDegree"), yesNo(t, course.counts_toward_degree)],
                  [t("detail.countsInGpa"), yesNo(t, course.counts_in_gpa)],
                  [t("detail.countsTowardCap"), yesNo(t, course.counts_toward_registration_cap)],
                  [t("detail.source"), course.source_reference],
                ]}
              />
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
