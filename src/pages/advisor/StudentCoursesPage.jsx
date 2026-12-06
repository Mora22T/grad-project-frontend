import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  Dialog,
  PageHeader,
  Pagination,
  StatCard,
} from "@/components/ui";
import { useListParams } from "@/hooks/useListParams";
import { advisorOfferingsApi } from "@/services/api/advisor/offerings";
import { advisorStudentsApi } from "@/services/api/advisor/students";
import { formatNumber } from "@/utils/format";
import {
  AdvisorFacts,
  AdvisorFilter,
  AdvisorSearch,
  AdvisorState,
  AdvisorStatus,
  AdvisorTermFilter,
  DegreeProgress,
} from "./AdvisorControls";
import {
  advisorUrl,
  codeLabel,
  ELIGIBILITY,
  optionsFor,
  pageNumber,
  paths,
  PROJECTIONS,
  termLabel,
} from "./advisorData";

const PAGE_SIZE = 10;

export default function StudentCoursesPage() {
  const { t } = useTranslation("advisor");
  const { studentId } = useParams();
  const { params, setParam, setPage } = useListParams();
  const { termId, eligibility, projection, q } = params;
  const [selectedCourse, setSelectedCourse] = useState(null);
  const request = { academic_term_id: termId, eligibility, projection };
  const query = useQuery({
    queryKey: ["advisor", "student-courses", studentId, request],
    queryFn: () => advisorStudentsApi.courses(studentId, request),
  });
  const data = query.isError ? undefined : query.data;
  const termList = useQuery({
    queryKey: ["advisor", "offering-terms"],
    enabled: query.isSuccess || query.error?.status === 400,
    queryFn: () => advisorOfferingsApi.list({ page_size: 1 }),
  });
  const effectiveTerm = data?.planning_term?.id ?? termId;
  const overview = advisorUrl(paths.studentOverview, { studentId, termId: effectiveTerm });
  const offering = (courseId) =>
    advisorUrl(paths.offeringForecast, { courseId, termId: effectiveTerm });
  const filtered = (data?.items ?? []).filter((row) =>
    `${row.code} ${row.title}`.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const page = Math.min(
    pageNumber(params.page),
    Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)),
  );
  const selected = filtered.find((row) => row.course_id === selectedCourse);
  const planTerm = (row) =>
    row.plan_year == null
      ? t("unknown")
      : t("planTerm", {
          term: codeLabel(t, "terms", row.plan_term),
          year: formatNumber(row.plan_year),
        });
  const columns = [
    {
      key: "course",
      header: t("course"),
      render: (row) => (
        <Link className="font-medium text-primary hover:underline" to={offering(row.course_id)}>
          <bdi>{row.code}</bdi>
          <span className="block font-normal">{row.title}</span>
          <small className="block font-normal text-on-surface-variant">
            {t("creditHours", { count: formatNumber(row.credits) })}
          </small>
        </Link>
      ),
    },
    { key: "term", header: t("planSequence"), render: planTerm },
    {
      key: "eligibility",
      header: t("eligibilityLabel"),
      render: (row) => <AdvisorStatus group="eligibility" value={row.eligibility} />,
    },
    {
      key: "projection",
      header: t("forecastState"),
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          <AdvisorStatus group="projection" value={row.projection} />
          <Badge tone="outline">
            {t(
              row.offering?.offering_forecast_id == null
                ? "decision.not_forecast"
                : "forecastAvailable",
            )}
          </Badge>
        </div>
      ),
    },
    {
      key: "offering",
      header: t("offeringStatus"),
      render: (row) => <AdvisorStatus group="decision" value={row.offering?.decision_status} />,
    },
    {
      key: "requisites",
      header: t("requisites"),
      render: (row) => (
        <Button size="sm" variant="ghost" onClick={() => setSelectedCourse(row.course_id)}>
          {t("inspect")}
        </Button>
      ),
    },
  ];
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div>
        <Button as={Link} variant="ghost" icon="arrow_back" to={overview}>
          {t("studentOverview")}
        </Button>
      </div>
      <PageHeader
        title={
          data
            ? t("studentCoursesNamed", {
                name: data.profile.full_name ?? data.profile.university_id,
              })
            : t("remainingCourses")
        }
        meta={
          data && (
            <>
              <Badge tone="outline">
                <bdi>{data.profile.university_id}</bdi>
              </Badge>
              <Badge tone="outline">{codeLabel(t, "bylaws", data.profile.bylaw_code)}</Badge>
              <Badge>{t("readOnly")}</Badge>
            </>
          )
        }
      />
      {!data ? (
        <>
          {query.error?.code === "HISTORICAL_RECORDS_ONLY" ? (
            <Alert tone="policy" title={t("historicalOnlyTitle")}>
              {t("historicalOnlyBody")}
            </Alert>
          ) : (
            <AdvisorState query={query} back={advisorUrl(paths.students, { termId })} />
          )}
          {query.error?.status === 400 && termList.data && (
            <Card className="p-4">
              <AdvisorTermFilter
                terms={termList.data.available_terms}
                term={termList.data.planning_term}
                value={termId}
                onChange={(value) => setParam("termId", value)}
              />
            </Card>
          )}
        </>
      ) : (
        <>
          <div className="grid items-start gap-4 sm:grid-cols-3">
            <StatCard label={t("remainingCourses")} value={formatNumber(data.counts.remaining)} />
            <StatCard label={t("eligibleCourses")} value={formatNumber(data.counts.eligible)} />
            <Card className="space-y-2 p-4">
              <h2 className="font-medium">{t("degreeProgress")}</h2>
              <DegreeProgress row={data.summary} />
            </Card>
          </div>
          {data.counts.unresolved > 0 && (
            <Alert tone="warning" title={t("unresolvedMeaning")}>
              {t("unresolvedEligibility")}
            </Alert>
          )}
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,4fr)_minmax(17rem,1fr)]">
            <Card className="min-w-0">
              <CardHeader title={t("sequenceAudit")} subtitle={termLabel(t, data.planning_term)} />
              <div className="grid items-end gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
                <AdvisorSearch value={q} onChange={(value) => setParam("q", value)} />
                <AdvisorTermFilter
                  terms={termList.data?.available_terms}
                  term={data.planning_term}
                  value={termId}
                  onChange={(value) => setParam("termId", value)}
                />
                <AdvisorFilter
                  label={t("eligibilityLabel")}
                  all={t("all")}
                  value={eligibility}
                  onChange={(value) => setParam("eligibility", value)}
                  options={optionsFor(t, "eligibility", ELIGIBILITY)}
                />
                <AdvisorFilter
                  label={t("forecastState")}
                  all={t("all")}
                  value={projection}
                  onChange={(value) => setParam("projection", value)}
                  options={optionsFor(t, "projection", PROJECTIONS)}
                />
              </div>
              <DataTable
                columns={columns}
                rows={filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)}
                getRowId={(row) => row.course_id}
                minWidth={800}
                caption={t("sequenceAudit")}
                empty={t("noCourses")}
              />
              <Pagination
                page={page}
                pageSize={PAGE_SIZE}
                total={filtered.length}
                onPageChange={setPage}
              />
            </Card>
            <Card className="min-w-0">
              <CardHeader title={t("standingRequirements")} />
              <div className="space-y-3 p-4">
                <AdvisorFacts
                  className="sm:grid-cols-1"
                  items={[
                    [
                      t("academicStanding"),
                      codeLabel(
                        t,
                        "standing",
                        data.summary.standing ?? data.summary.standing_status,
                      ),
                    ],
                    [
                      t("nextStanding"),
                      data.next_standing ? codeLabel(t, "standing", data.next_standing.level) : "—",
                    ],
                    [t("minCredits"), formatNumber(data.next_standing?.min_credits_passed)],
                  ]}
                />
                {data.next_standing?.source_reference && (
                  <p className="text-body-sm text-on-surface-variant">
                    {data.next_standing.source_reference}
                  </p>
                )}
                <p className="text-body-sm">{t("governance")}</p>
              </div>
            </Card>
          </div>
        </>
      )}
      {selected && (
        <Dialog
          open
          size="lg"
          title={`${selected.code} · ${selected.title}`}
          onClose={() => setSelectedCourse(null)}
          footer={
            <Button as={Link} variant="secondary" to={offering(selected.course_id)}>
              {t("offeringDetail")}
            </Button>
          }
        >
          <p className="mb-4 text-body-sm text-on-surface-variant">{t("requisiteLogic")}</p>
          {selected.requisite_groups.length ? (
            <div className="space-y-3">
              {selected.requisite_groups.map((group) => (
                <section
                  key={group.group_number}
                  className="space-y-2 rounded-lg bg-surface-container-low p-3"
                >
                  <h3 className="font-medium">
                    {t("group", { number: formatNumber(group.group_number) })}
                  </h3>
                  <ul className="space-y-2">
                    {group.requirements.map((row) => (
                      <li key={row.requisite_id}>
                        <div className="flex flex-wrap items-center gap-2">
                          <bdi>
                            {row.required_course_code ??
                              row.placement_code ??
                              codeLabel(t, "standing", row.standing_level)}
                          </bdi>
                          <AdvisorStatus
                            group="requirement"
                            value={row.met == null ? "unresolved" : row.met ? "met" : "unmet"}
                          />
                        </div>
                        {row.unresolved_reason && (
                          <p className="text-body-sm">
                            {codeLabel(t, "reasons", row.unresolved_reason)}
                          </p>
                        )}
                        {row.source_reference && (
                          <p className="text-body-sm text-on-surface-variant">
                            {row.source_reference}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          ) : (
            <p>{t("noRequisites")}</p>
          )}
        </Dialog>
      )}
    </div>
  );
}
