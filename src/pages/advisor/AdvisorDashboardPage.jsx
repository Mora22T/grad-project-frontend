import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Icon,
  PageHeader,
  Pagination,
  StatCard,
} from "@/components/ui";
import { useListParams } from "@/hooks/useListParams";
import { advisorDashboardApi } from "@/services/api/advisor/dashboard";
import { formatNumber } from "@/utils/format";
import { AdvisorNotice, AdvisorState, AdvisorStatus, DegreeProgress } from "./AdvisorControls";
import { advisorUrl, codeLabel, pageNumber, paths, termLabel } from "./advisorData";

const PAGE_SIZE = 8;

export default function AdvisorDashboardPage() {
  const { t } = useTranslation("advisor");
  const { params, setPage } = useListParams();
  const request = { page: pageNumber(params.page), page_size: PAGE_SIZE };
  const query = useQuery({
    queryKey: ["advisor", "dashboard", request],
    queryFn: () => advisorDashboardApi.get(request),
    placeholderData: keepPreviousData,
  });
  const data = query.isError ? undefined : query.data;
  const termId = data?.planning_term?.id;
  return (
    <div className="flex min-w-0 flex-col gap-6">
      {data && <AdvisorNotice />}
      <PageHeader
        title={t("dashboard")}
        description={t("dashboardIntro")}
        meta={data && <Badge tone="outline">{termLabel(t, data.planning_term)}</Badge>}
        actions={
          data && (
            <>
              <Button
                as={Link}
                icon="groups"
                variant="secondary"
                to={advisorUrl(paths.students, { termId })}
              >
                {t("students")}
              </Button>
              <Button as={Link} icon="monitoring" to={advisorUrl(paths.offerings, { termId })}>
                {t("offerings")}
              </Button>
            </>
          )
        }
      />
      {!data ? (
        <AdvisorState query={query} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard
              icon="groups"
              label={t("assigned")}
              value={formatNumber(data.caseload.total)}
              hint={t("assignedHint")}
              footer={
                <>
                  <span className="text-on-surface-variant">{t("advisor")}</span>
                  <strong>{data.advisor.full_name}</strong>
                </>
              }
            />
            {data.caseload.by_bylaw.map((row) => (
              <StatCard
                key={row.bylaw_code}
                icon="school"
                label={codeLabel(t, "bylaws", row.bylaw_code)}
                value={formatNumber(row.count)}
                hint={t("bylawHint")}
                footer={
                  <>
                    <span className="text-on-surface-variant">{t("graduationBaseline")}</span>
                    <strong>
                      {t("degreeCredits", { count: formatNumber(row.graduation_credits) })}
                    </strong>
                  </>
                }
              />
            ))}
          </div>
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <Card className="min-w-0">
              <CardHeader title={t("adviseeProgress")} subtitle={t("progressHint")} />
              {data.progress.length ? (
                <ul className="divide-y divide-outline-variant/60 px-4">
                  {data.progress.map((row) => (
                    <li key={row.student_id} className="space-y-2 py-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            className="font-medium text-primary hover:underline"
                            to={advisorUrl(paths.studentOverview, {
                              studentId: row.student_id,
                              termId,
                            })}
                          >
                            {row.full_name ?? row.university_id}
                          </Link>
                          {row.full_name && (
                            <bdi className="ms-2 text-xs text-on-surface-variant">
                              {row.university_id}
                            </bdi>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <Badge tone="outline">{codeLabel(t, "bylaws", row.bylaw_code)}</Badge>
                          <AdvisorStatus
                            group="standing"
                            value={row.standing ?? row.standing_status}
                          />
                        </div>
                      </div>
                      <DegreeProgress row={row} />
                    </li>
                  ))}
                </ul>
              ) : (
                <AdvisorState empty="noStudents" />
              )}
              {data.progress_page.total > PAGE_SIZE && (
                <Pagination
                  page={data.progress_page.page}
                  pageSize={data.progress_page.page_size}
                  total={data.progress_page.total}
                  onPageChange={setPage}
                />
              )}
              <p className="m-4 mt-0 flex items-center gap-2 rounded-lg bg-surface-container-low p-3 text-body-sm text-on-surface-variant">
                <Icon name="sync" size={18} />
                {t("progressNote")}
              </p>
            </Card>
            <div className="min-w-0 space-y-5">
              <Card>
                <CardHeader
                  title={t("attention")}
                  subtitle={t("flaggedCount", { count: formatNumber(data.caseload.flagged_count) })}
                />
                {data.attention.length ? (
                  <ul className="divide-y divide-outline-variant/60 px-4">
                    {data.attention.map((row) => (
                      <li key={row.student_id} className="space-y-2 py-3">
                        <Link
                          className="font-medium text-primary hover:underline"
                          to={advisorUrl(paths.studentOverview, {
                            studentId: row.student_id,
                            termId,
                          })}
                        >
                          {row.full_name ?? row.university_id}
                        </Link>
                        <div className="flex flex-wrap gap-1.5">
                          {row.flags.map((flag) => (
                            <Badge key={flag} tone="warning">
                              {codeLabel(t, "flags", flag)}
                            </Badge>
                          ))}
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="p-4 text-on-surface-variant">{t("noAttention")}</p>
                )}
                {data.caseload.flagged_count > data.attention.length && (
                  <div className="px-4 pb-4">
                    <Button
                      as={Link}
                      variant="ghost"
                      size="sm"
                      to={advisorUrl(paths.students, { termId })}
                    >
                      {t("seeAllStudents")}
                    </Button>
                  </div>
                )}
              </Card>
              <Card>
                <CardHeader
                  title={t("upcoming")}
                  subtitle={termLabel(t, data.planning_term)}
                  actions={
                    <Button
                      as={Link}
                      variant="ghost"
                      size="sm"
                      to={advisorUrl(paths.offerings, { termId, relevant: "true" })}
                    >
                      {t("viewOfferings")}
                    </Button>
                  }
                />
                <dl className="grid grid-cols-2 gap-2 p-4">
                  {[
                    ["relevantCourses", data.offering_overview.advisee_relevant_course_count],
                    ["decision.open", data.offering_overview.open_count],
                    ["decision.not_open", data.offering_overview.not_open_count],
                    ["decision.not_decided", data.offering_overview.not_decided_count],
                    ["decision.not_forecast", data.offering_overview.not_forecast_count],
                  ].map(([key, value]) => (
                    <div className="rounded-lg bg-surface-container-low p-3" key={key}>
                      <dt className="text-body-sm text-on-surface-variant">{t(key)}</dt>
                      <dd className="font-medium">{formatNumber(value)}</dd>
                    </div>
                  ))}
                </dl>
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
