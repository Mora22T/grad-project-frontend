import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { generatePath, Link } from "react-router";
import {
  Alert,
  Badge,
  Button,
  Card,
  DataTable,
  ErrorState,
  Field,
  Icon,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  StatCard,
  Tabs,
} from "@/components/ui";
import { PageLoader } from "@/components/common/PageLoader";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useListParams } from "@/hooks/useListParams";
import { PATHS } from "@/routes/paths";
import { studentApi } from "@/services/api/student/student";
import { formatDate, formatNumber } from "@/utils/format";

const PAGE_SIZE = 20;
const DECISIONS = ["open", "not_open", "not_decided", "not_forecast"];
const ELIGIBILITY = ["passed", "eligible", "not_eligible", "unresolved"];
const PLAN_STATUSES = ["behind", "this_term", "later"];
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

function label(t, group, value) {
  return value == null ? "—" : t(`${group}.${value}`, { defaultValue: "—" });
}

function termLabel(t, term) {
  if (!term?.term_type || term.academic_year == null) return null;
  return t("termLabel", {
    season: label(t, "terms", term.term_type),
    year: formatNumber(term.academic_year, { useGrouping: false }),
  });
}

function Status({ group, value }) {
  const { t } = useTranslation("studentExpectedOfferings");
  if (value == null) return "—";
  return (
    <Badge dot tone={TONES[value] ?? "neutral"}>
      {label(t, group, value)}
    </Badge>
  );
}

const detailsUrl = (courseId) =>
  generatePath(PATHS.student.offeringDetails, { courseId: String(courseId) });

export default function ExpectedOfferingsPage() {
  const { t } = useTranslation("studentExpectedOfferings");
  const { params, sort, setParam, setSort, setPage, reset } = useListParams(
    {},
    { pageSize: PAGE_SIZE },
  );
  const q = useDebouncedValue(params.q);
  const show = params.show ?? "";
  const request = {
    academic_term_id: params.academic_term_id || undefined,
    q: q || undefined,
    decision_status: params.decision_status || undefined,
    eligibility: params.eligibility || undefined,
    plan_status: params.plan_status || undefined,
    on_my_plan: show === "on_my_plan" ? true : undefined,
    expected_for_me: show === "expected_for_me" ? true : undefined,
    sort: params.sort || undefined,
    page: params.page,
    page_size: PAGE_SIZE,
  };
  const query = useQuery({
    queryKey: ["student", "expected-offerings", request],
    queryFn: () => studentApi.expectedOfferings(request),
    placeholderData: (previous) => previous,
  });

  if (query.isPending) return <PageLoader />;
  if (query.isError && !query.data) {
    return (
      <div className="flex min-w-0 flex-col gap-6">
        <PageHeader title={t("titleNoTerm")} description={t("availabilityNotice")} />
        <Card>
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        </Card>
      </div>
    );
  }

  const { term, run, summary, items, total, page, page_size: pageSize } = query.data;
  const termName = termLabel(t, term);
  const filtered = Boolean(
    params.q || params.decision_status || params.eligibility || params.plan_status || show,
  );

  const columns = [
    {
      key: "code",
      header: t("table.course"),
      sortable: true,
      render: (row) => (
        <div className="min-w-0">
          <Link
            className="font-medium text-primary hover:underline"
            to={detailsUrl(row.course_id)}
          >
            <bdi>{row.code}</bdi>
          </Link>
          <span className="block text-body-sm text-on-surface-variant">{row.title}</span>
          <div className="mt-1 flex flex-wrap gap-1">
            {row.expected_for_me && (
              <Badge tone="success" icon="event_available">
                {t("table.expected")}
              </Badge>
            )}
            {row.on_my_plan && !row.expected_for_me && (
              <Badge tone="outline">{t("table.onPlan")}</Badge>
            )}
            {row.plan_status && <Status group="planStatus" value={row.plan_status} />}
          </div>
        </div>
      ),
    },
    {
      key: "credits",
      header: t("table.credits"),
      sortable: true,
      align: "end",
      render: (row) => formatNumber(row.credits),
    },
    {
      key: "eligibility",
      header: t("table.eligibility"),
      render: (row) => (
        <div className="flex flex-col items-start gap-1">
          <Status group="eligibility" value={row.eligibility} />
          {row.blocked_by?.length > 0 && (
            <small className="text-on-surface-variant">
              <bdi>
                {t("table.blockedBy", { codes: row.blocked_by.map((b) => b.code).join(", ") })}
              </bdi>
            </small>
          )}
        </div>
      ),
    },
    {
      key: "decision_status",
      header: t("table.availability"),
      sortable: true,
      render: (row) => <Status group="decision" value={row.decision_status} />,
    },
    {
      key: "details",
      header: <span className="sr-only">{t("table.details")}</span>,
      align: "end",
      render: (row) => (
        <Link
          className="inline-flex items-center gap-1 text-label-md font-medium whitespace-nowrap text-primary hover:underline"
          to={detailsUrl(row.course_id)}
        >
          {t("table.offeringDetails")}
          <Icon name="chevron_right" size={18} className="rtl:rotate-180" />
        </Link>
      ),
    },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        eyebrow={[t("eyebrow.planning"), t("eyebrow.offerings"), termName].filter(Boolean)}
        title={termName ? t("title", { term: termName }) : t("titleNoTerm")}
        description={
          <span className="inline-flex items-center gap-2">
            <Icon name="info" size={18} />
            {t("availabilityNotice")}
          </span>
        }
        meta={
          run && (
            <>
              <Badge tone="outline" icon="query_stats">
                {t("run.label", { method: run.method_label ?? "—" })}
              </Badge>
              <Badge tone="outline">
                {t("run.finished", { date: formatDate(run.finished_at, "datetime") })}
              </Badge>
            </>
          )
        }
      />

      {!run && <Alert tone="info">{t("run.none")}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon="view_list"
          label={t("stats.courses")}
          value={formatNumber(summary?.course_count)}
        />
        <StatCard
          icon="route"
          label={t("stats.onMyPlan")}
          value={formatNumber(summary?.on_my_plan)}
          hint={t("stats.onMyPlanHint")}
        />
        <StatCard
          icon="event_available"
          label={t("stats.expectedForMe")}
          value={formatNumber(summary?.expected_for_me)}
          hint={t("stats.expectedForMeHint")}
        />
        <StatCard
          icon="how_to_reg"
          label={t("stats.decisions")}
          value={formatNumber(summary?.open)}
          hint={t("stats.decisionsHint", {
            notOpen: formatNumber(summary?.not_open),
            notDecided: formatNumber(summary?.not_decided),
          })}
        />
      </div>

      <Card className="min-w-0">
        <div className="flex flex-col gap-4 p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <SearchInput
              aria-label={t("controls.search")}
              placeholder={t("controls.search")}
              value={params.q ?? ""}
              onChange={(event) => setParam("q", event.target.value)}
              className="lg:w-80"
            />
            <Tabs
              label={t("controls.decisionTabs")}
              value={params.decision_status ?? ""}
              onChange={(value) => setParam("decision_status", value)}
              items={[
                { value: "", label: t("controls.all"), count: summary?.course_count },
                ...DECISIONS.map((value) => ({
                  value,
                  label: label(t, "decision", value),
                  count: summary?.[value],
                })),
              ]}
            />
          </div>
          <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Filter
              label={t("controls.eligibility")}
              value={params.eligibility}
              onChange={(value) => setParam("eligibility", value)}
              options={[
                { value: "", label: t("controls.all") },
                ...ELIGIBILITY.map((value) => ({ value, label: label(t, "eligibility", value) })),
              ]}
            />
            <Filter
              label={t("controls.planStatus")}
              value={params.plan_status}
              onChange={(value) => setParam("plan_status", value)}
              options={[
                { value: "", label: t("controls.all") },
                ...PLAN_STATUSES.map((value) => ({
                  value,
                  label: label(t, "planStatus", value),
                })),
              ]}
            />
            <Filter
              label={t("controls.show")}
              value={show}
              onChange={(value) => setParam("show", value)}
              options={[
                { value: "", label: t("controls.allCourses") },
                { value: "on_my_plan", label: t("controls.onMyPlanOnly") },
                { value: "expected_for_me", label: t("controls.expectedOnly") },
              ]}
            />
            {filtered && (
              <Button variant="ghost" icon="filter_alt_off" onClick={reset}>
                {t("controls.reset")}
              </Button>
            )}
          </div>
        </div>
        {query.isError && <ErrorState error={query.error} onRetry={() => query.refetch()} />}
        <DataTable
          columns={columns}
          rows={items}
          getRowId={(row) => row.course_id}
          sort={sort}
          onSortChange={setSort}
          minWidth={980}
          caption={t("table.caption")}
          empty={t("table.empty")}
        />
        <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
      </Card>

    </div>
  );
}

function Filter({ label: text, value, onChange, options }) {
  return (
    <Field label={text}>
      {(props) => (
        <Select
          {...props}
          value={value ?? ""}
          onChange={(event) => onChange(event.target.value)}
          options={options}
        />
      )}
    </Field>
  );
}
