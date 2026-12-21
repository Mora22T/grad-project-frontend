import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import {
  Alert,
  Badge,
  Card,
  CardHeader,
  DataTable,
  PageHeader,
  Pagination,
  ProgressBar,
  StatCard,
} from "@/components/ui";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useListParams } from "@/hooks/useListParams";
import { advisorOfferingsApi } from "@/services/api/advisor/offerings";
import { formatDate, formatNumber, formatWhole } from "@/utils/format";
import {
  AdvisorFilter,
  AdvisorNotice,
  AdvisorSearch,
  AdvisorState,
  AdvisorStatus,
  AdvisorTermFilter,
} from "./AdvisorControls";
import {
  advisorUrl,
  BYLAWS,
  codeLabel,
  COMPONENTS,
  DECISIONS,
  optionsFor,
  pageNumber,
  paths,
  termLabel,
} from "./advisorData";

const PAGE_SIZE = 10;

export default function OfferingForecastPage() {
  const { t } = useTranslation("advisor");
  const { params, setParam, setPage } = useListParams();
  const { termId, bylaw, method, status, relevant } = params;
  const q = useDebouncedValue(params.q);
  const request = {
    academic_term_id: termId,
    bylaw,
    method,
    decision_status: status,
    relevant,
    q,
    page: pageNumber(params.page),
    page_size: PAGE_SIZE,
  };
  const query = useQuery({
    queryKey: ["advisor", "offerings", request],
    queryFn: () => advisorOfferingsApi.list(request),
  });
  const recovery = useQuery({
    queryKey: ["advisor", "offering-terms"],
    enabled: Boolean(termId) || query.isSuccess,
    queryFn: () => advisorOfferingsApi.list({ page_size: 1 }),
  });
  const data = query.isError ? undefined : query.data;
  const term = data?.planning_term;
  const availableTerms = data?.available_terms ?? recovery.data?.available_terms;
  const totalsByBylaw = data?.totals.headcount_by_bylaw ?? [];
  const maxDemand = Math.max(1, ...totalsByBylaw.map((row) => Number(row.predicted_headcount)));
  // Bars for the courses on this page with demand; a course belongs to one bylaw, so no sums.
  const topCourses = (data?.items ?? [])
    .filter((row) => Number(row.predicted_headcount) > 0)
    .sort((a, b) => Number(b.predicted_headcount) - Number(a.predicted_headcount))
    .slice(0, 8);
  const topMax = Math.max(1, ...topCourses.map((row) => Number(row.predicted_headcount)));
  const columns = [
    {
      key: "course",
      header: t("course"),
      render: (row) => (
        <Link
          className="font-medium text-primary hover:underline"
          to={advisorUrl(paths.offeringForecast, { courseId: row.course_id, termId: term?.id })}
        >
          <bdi>{row.code}</bdi>
          <span className="block font-normal">{row.title}</span>
          <small className="block font-normal text-on-surface-variant">
            {codeLabel(t, "bylaws", row.bylaw_code)}
          </small>
        </Link>
      ),
    },
    {
      key: "headcount",
      header: t("headcount"),
      align: "end",
      render: (row) => formatWhole(row.predicted_headcount),
    },
    {
      key: "unresolved",
      header: t("unresolvedPairs"),
      render: (row) =>
        row.unresolved_pair_count == null ? (
          "—"
        ) : (
          <Badge tone={row.is_incomplete || row.unresolved_pair_count > 0 ? "warning" : "success"}>
            {formatNumber(row.unresolved_pair_count)}
          </Badge>
        ),
    },
    {
      key: "sections",
      header: t("impliedSections"),
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {COMPONENTS.flatMap((type) =>
            row[`implied_${type}_sections`] == null
              ? []
              : [
                  <Badge key={type} tone="outline">
                    {t(`components.${type}`)} · {formatNumber(row[`implied_${type}_sections`])}
                  </Badge>,
                ],
          )}
          {row.implied_sections_total == null && "—"}
        </div>
      ),
    },
    {
      key: "status",
      header: t("offeringStatus"),
      render: (row) => <AdvisorStatus group="decision" value={row.decision_status} />,
    },
    {
      key: "relevant",
      header: t("relevantAdvisees"),
      render: (row) => formatNumber(row.advisee_count),
    },
  ];
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title={t("offerings")}
        description={term ? termLabel(t, term) : t("offeringsIntro")}
        meta={<Badge tone="outline">{t("readOnly")}</Badge>}
      />
      {data && (
        <>
          {!data.forecast_run && <Alert tone="info">{t("noForecast")}</Alert>}
          {data.forecast_run && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                icon="view_list"
                label={t("forecastCourses")}
                value={formatNumber(data.totals.course_count)}
                hint={t("runDate", { date: formatDate(data.forecast_run.finished_at, "datetime") })}
              />
              <StatCard
                icon="flag"
                label={t("unresolvedPairs")}
                value={formatNumber(data.totals.unresolved_pair_count)}
              />
              <StatCard
                icon="view_column"
                label={t("impliedSections")}
                value={formatNumber(data.totals.implied_sections)}
              />
              <StatCard
                icon="groups"
                label={t("relevantCourses")}
                value={formatNumber(data.totals.advisee_relevant_count)}
              />
            </div>
          )}
        </>
      )}
      <Card className="min-w-0">
        <CardHeader title={t("offeringMatrix")} subtitle={t("offeringsIntro")} />
        <div className="grid items-end gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
          <AdvisorSearch value={params.q} onChange={(value) => setParam("q", value)} />
          {(availableTerms || term) && (
            <AdvisorTermFilter
              terms={availableTerms}
              term={term ?? recovery.data?.planning_term}
              value={termId}
              onChange={(value) => setParam("termId", value)}
            />
          )}
          <AdvisorFilter
            label={t("bylaw")}
            all={t("all")}
            value={bylaw}
            onChange={(value) => setParam("bylaw", value)}
            options={optionsFor(t, "bylaws", BYLAWS)}
          />
          <AdvisorFilter
            label={t("forecastMethod")}
            all={t("all")}
            value={method}
            onChange={(value) => setParam("method", value)}
            options={optionsFor(t, "methods", ["rates", "simple_count"])}
          />
          <AdvisorFilter
            label={t("offeringStatus")}
            all={t("all")}
            value={status}
            onChange={(value) => setParam("status", value)}
            options={optionsFor(t, "decision", DECISIONS)}
          />
          <AdvisorFilter
            label={t("relevance")}
            all={t("all")}
            value={relevant}
            onChange={(value) => setParam("relevant", value)}
            options={[{ value: "true", label: t("adviseeRelevantOnly") }]}
          />
        </div>
        {!data ? (
          <AdvisorState query={query} />
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={data.items}
              getRowId={(row) => row.course_id}
              minWidth={830}
              caption={t("offeringMatrix")}
              empty={t("noCourses")}
            />
            <Pagination
              page={data.page}
              pageSize={data.page_size}
              total={data.total}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>
      {topCourses.length > 0 && (
        <Card className="min-w-0">
          <CardHeader title={t("courseDemand")} subtitle={t("courseDemandHint")} />
          <ul className="flex h-56 items-end gap-3 overflow-x-auto px-4 pt-2 pb-4">
            {topCourses.map((row) => (
              <li key={row.course_id} className="flex h-full w-24 shrink-0 flex-col justify-end">
                <div className="flex flex-1 items-end rounded-t-md bg-surface-container-low">
                  <div
                    className={`grow-y w-full rounded-t-md ${row.bylaw_code === "bylaw_2025" ? "bg-primary-container" : "bg-secondary"}`}
                    style={{ height: `${(Number(row.predicted_headcount) / topMax) * 100}%` }}
                    title={`${row.code}: ${formatWhole(row.predicted_headcount)}`}
                  />
                </div>
                <p className="mt-2 text-center text-body-sm">
                  <bdi className="block font-medium">{row.code}</bdi>
                  {formatNumber(row.predicted_headcount)}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {totalsByBylaw.length > 0 && (
        <Card>
          <CardHeader title={t("demandDistribution")} subtitle={t("bylawTotalsHint")} />
          <div className="grid gap-4 p-4 sm:grid-cols-2">
            {totalsByBylaw.map((row) => (
              <div
                className="space-y-2 rounded-lg bg-surface-container-low p-3"
                key={row.bylaw_code}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>{codeLabel(t, "bylaws", row.bylaw_code)}</span>
                  <strong>{formatNumber(row.predicted_headcount)}</strong>
                </div>
                <ProgressBar
                  value={Number(row.predicted_headcount)}
                  max={maxDemand}
                  label={codeLabel(t, "bylaws", row.bylaw_code)}
                />
              </div>
            ))}
          </div>
        </Card>
      )}
      {data && <AdvisorNotice />}
    </div>
  );
}
