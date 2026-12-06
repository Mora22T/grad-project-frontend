import { useEffect, useState } from "react";
import { generatePath, Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardFooter,
  CardHeader,
  DataTable,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  Icon,
  PageHeader,
  Pagination,
  ProgressBar,
  SearchInput,
  Select,
  Skeleton,
  StatCard,
} from "@/components/ui";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useListParams } from "@/hooks/useListParams";
import { PATHS } from "@/routes/paths";
import { studentApi } from "@/services/api/student/student";
import { formatDate, formatNumber } from "@/utils/format";

const PAGE_SIZE = 25;
const FILTERS = {
  plan_status: ["behind", "this_term", "later"],
  eligibility: ["eligible", "not_eligible", "unresolved"],
  decision_status: ["open", "not_open", "not_decided", "not_forecast"],
  expected_for_me: ["true", "false"],
};
const DEFAULTS = Object.fromEntries(Object.keys(FILTERS).map((key) => [key, ""]));

// Display tones only: the values themselves come from the API.
const TONES = {
  plan_status: { behind: "warning", this_term: "info", later: "neutral" },
  eligibility: { eligible: "success", not_eligible: "danger", unresolved: "warning" },
  decision_status: {
    open: "success",
    not_open: "danger",
    not_decided: "neutral",
    not_forecast: "outline",
  },
};

const offeringPath = (courseId) => generatePath(PATHS.student.offeringDetails, { courseId });

function Status({ group, value }) {
  const { t } = useTranslation("studentCourses");
  if (value == null) return <span className="text-on-surface-variant">—</span>;
  return (
    <Badge tone={TONES[group][value] ?? "neutral"} dot>
      {t(`${group}.${value}`, { defaultValue: value })}
    </Badge>
  );
}

export default function MyCoursesPage() {
  const { t } = useTranslation("studentCourses");
  const { params, sort, setParam, setSort, setPage, reset } = useListParams(DEFAULTS, {
    pageSize: PAGE_SIZE,
  });
  const [search, setSearch] = useState(params.q);
  const debouncedSearch = useDebouncedValue(search);
  useEffect(() => {
    if (debouncedSearch !== params.q) setParam("q", debouncedSearch);
  }, [debouncedSearch, params.q, setParam]);
  const [selectedId, setSelectedId] = useState(null);

  const query = useQuery({
    queryKey: ["student", "my-courses", params],
    queryFn: () => studentApi.myCourses(params),
    placeholderData: (previous) => previous,
  });
  const data = query.data;

  const termLabel = (year, type) =>
    year == null
      ? "—"
      : t("termLabel", { term: t(`termType.${type}`, { defaultValue: type }), year });
  const planTerm = (row) =>
    row.plan_study_year == null
      ? "—"
      : t("planTerm", {
          year: formatNumber(row.plan_study_year),
          term: t(`termType.${row.plan_term_type}`, { defaultValue: row.plan_term_type }),
        });
  const filtersActive = params.q !== "" || Object.keys(FILTERS).some((key) => params[key] !== "");
  const resetFilters = () => {
    setSearch("");
    reset();
  };

  if (query.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-16 w-80" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-36 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }
  if (query.isError) {
    return <ErrorState error={query.error} onRetry={query.refetch} title={t("loadError")} />;
  }

  const { summary, credit_limit: limit, planning_position: position } = data;
  const selected = data.items.find((row) => row.course_id === selectedId);

  const columns = [
    {
      key: "code",
      header: t("table.code"),
      sortable: true,
      render: (row) => (
        <Link
          to={offeringPath(row.course_id)}
          className="font-mono font-medium whitespace-nowrap text-primary hover:underline"
        >
          <bdi>{row.code}</bdi>
        </Link>
      ),
    },
    {
      key: "title",
      header: t("table.title"),
      sortable: true,
      render: (row) => (
        <div className="min-w-0">
          <p className="font-medium text-on-surface">{row.title}</p>
          <p className="text-body-sm text-on-surface-variant">
            {t("credits", { value: formatNumber(row.credits) })}
            {row.attempts > 0 && (
              <>
                {" · "}
                {t("attempts", { value: formatNumber(row.attempts) })}
                {row.last_attempt && (
                  <>
                    {" · "}
                    {t("lastAttempt", {
                      result:
                        row.last_attempt.letter ??
                        t(`attemptState.${row.last_attempt.attempt_state}`, {
                          defaultValue: row.last_attempt.attempt_state,
                        }),
                      term: termLabel(row.last_attempt.academic_year, row.last_attempt.term_type),
                    })}
                  </>
                )}
              </>
            )}
          </p>
        </div>
      ),
    },
    { key: "plan_order", header: t("table.planTerm"), sortable: true, render: planTerm },
    {
      key: "plan_status",
      header: t("table.planStatus"),
      sortable: true,
      render: (row) => <Status group="plan_status" value={row.plan_status} />,
    },
    {
      key: "eligibility",
      header: t("table.eligibility"),
      sortable: true,
      render: (row) => (
        <div className="space-y-1">
          <Status group="eligibility" value={row.eligibility} />
          {row.blocked_by.length > 0 && (
            <p className="text-body-sm text-on-surface-variant">
              {t("blockedBy")} <bdi>{row.blocked_by.map((b) => b.code).join(", ")}</bdi>
            </p>
          )}
        </div>
      ),
    },
    {
      key: "offering",
      header: t("table.offering"),
      render: (row) => (
        <div className="space-y-1">
          <Status group="decision_status" value={row.offering?.decision_status} />
        </div>
      ),
    },
    {
      key: "action",
      header: t("table.action"),
      align: "end",
      render: (row) => (
        <Button
          size="sm"
          variant="ghost"
          icon="account_tree"
          onClick={() => setSelectedId(row.course_id)}
        >
          {t("table.requisites")}
        </Button>
      ),
    },
  ];

  const filterOptions = (key) => [
    { value: "", label: t("filters.all") },
    ...FILTERS[key].map((value) => ({ value, label: t(`${key}.${value}`) })),
  ];

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title={t("title")}
        description={t("subtitle")}
        meta={
          <>
            <Badge tone="outline" icon="calendar_today">
              {t("planningTerm", {
                term: termLabel(data.term?.academic_year, data.term?.term_type),
              })}
            </Badge>
            {position?.study_year != null && (
              <Badge tone="outline">
                {t("position", {
                  year: formatNumber(position.study_year),
                  term: t(`termType.${position.term_type}`, { defaultValue: position.term_type }),
                  ordinal: formatNumber(position.ordinal),
                })}
              </Badge>
            )}
            {data.source_sheet && (
              <Badge tone="outline" icon="description">
                <bdi>{data.source_sheet}</bdi>
              </Badge>
            )}
            <Badge tone={data.run ? "info" : "neutral"} icon="insights">
              {data.run
                ? t("runFinished", { date: formatDate(data.run.finished_at, "datetime") })
                : t("noRun")}
            </Badge>
          </>
        }
      />

      <Alert tone="info" title={t("notice")}>
        {t("noticeText")}
      </Alert>

      {!data.has_template ? (
        <Card>
          <EmptyState
            icon="map"
            title={t("noSheet.title")}
            description={t("noSheet.description")}
          />
        </Card>
      ) : (
        <>
          <div className="grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label={t("summary.remaining")}
              icon="account_tree"
              value={formatNumber(summary.remaining)}
              hint={t("summary.remainingCredits", {
                value: formatNumber(summary.remaining_credits),
              })}
              footer={
                <span className="text-on-surface-variant">
                  {t("summary.electiveSlots", { value: formatNumber(summary.open_elective_slots) })}
                </span>
              }
            />
            <StatCard
              label={t("summary.thisTerm")}
              icon="event_upcoming"
              value={formatNumber(summary.this_term)}
              hint={t("summary.expectedForMe", { value: formatNumber(summary.expected_for_me) })}
              footer={
                <>
                  <span className="text-on-surface-variant">
                    {t("summary.behind", { value: formatNumber(summary.behind) })}
                  </span>
                  <span className="text-on-surface-variant">
                    {t("summary.later", { value: formatNumber(summary.later) })}
                  </span>
                </>
              }
            />
            <StatCard
              label={t("summary.eligible")}
              icon="rule"
              value={formatNumber(summary.eligible)}
              hint={t("summary.ofRemaining", { value: formatNumber(summary.remaining) })}
              footer={
                <div className="flex w-full flex-col gap-2">
                  <ProgressBar
                    value={summary.eligible ?? 0}
                    max={summary.remaining ?? 0}
                    tone="success"
                    label={t("summary.eligible")}
                  />
                  <span className="text-on-surface-variant">
                    {t("summary.notEligible", {
                      notEligible: formatNumber(summary.not_eligible),
                      unresolved: formatNumber(summary.unresolved),
                    })}
                  </span>
                </div>
              }
            />
            <StatCard
              label={t("summary.creditLimit")}
              icon="speed"
              value={formatNumber(limit?.max_credits)}
              badge={
                limit?.graduating ? <Badge tone="info">{t("summary.graduating")}</Badge> : null
              }
              hint={
                limit?.matched_row
                  ? t(`population.${limit.matched_row.population}`, {
                      defaultValue: limit.matched_row.population,
                    })
                  : t("summary.noLimitRow")
              }
              footer={
                limit?.matched_row?.source_reference && (
                  <span className="text-on-surface-variant">
                    {limit.matched_row.source_reference}
                  </span>
                )
              }
            />
          </div>

          {summary.unresolved > 0 && (
            <Alert tone="warning" title={t("unresolved.title")}>
              {t("unresolved.description")}
            </Alert>
          )}

          <Card className="min-w-0">
            <CardHeader
              title={t("table.heading")}
              subtitle={t("table.count", { value: formatNumber(data.total) })}
              actions={
                filtersActive && (
                  <Button size="sm" variant="ghost" icon="filter_alt_off" onClick={resetFilters}>
                    {t("filters.reset")}
                  </Button>
                )
              }
            />
            <div className="grid items-end gap-3 px-5 pb-4 sm:grid-cols-2 xl:grid-cols-5">
              <Field label={t("filters.search")} className="xl:col-span-1">
                {(props) => (
                  <SearchInput
                    {...props}
                    value={search}
                    placeholder={t("filters.searchPlaceholder")}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                )}
              </Field>
              {Object.keys(FILTERS).map((key) => (
                <Field key={key} label={t(`filters.${key}`)}>
                  {(props) => (
                    <Select
                      {...props}
                      value={params[key]}
                      options={filterOptions(key)}
                      onChange={(event) => setParam(key, event.target.value)}
                    />
                  )}
                </Field>
              ))}
            </div>
            <div className={query.isFetching ? "fade-swap opacity-70" : "fade-swap"}>
              {data.items.length === 0 ? (
                <EmptyState
                  icon={filtersActive ? "search_off" : "task_alt"}
                  title={filtersActive ? t("empty.filteredTitle") : t("empty.noneTitle")}
                  description={
                    filtersActive ? t("empty.filteredDescription") : t("empty.noneDescription")
                  }
                  action={
                    filtersActive && (
                      <Button variant="secondary" onClick={resetFilters}>
                        {t("filters.reset")}
                      </Button>
                    )
                  }
                />
              ) : (
                <>
                  <DataTable
                    columns={columns}
                    rows={data.items}
                    getRowId={(row) => row.course_id}
                    sort={sort}
                    onSortChange={setSort}
                    minWidth={960}
                    caption={t("table.heading")}
                  />
                  <Pagination
                    page={data.page ?? params.page}
                    pageSize={data.page_size ?? PAGE_SIZE}
                    total={data.total ?? 0}
                    onPageChange={setPage}
                  />
                </>
              )}
            </div>
            <CardFooter>
              <span className="flex items-center gap-1.5">
                <Icon name="info" size={16} />
                {t("table.footer")}
              </span>
            </CardFooter>
          </Card>
        </>
      )}

      {selected && (
        <Dialog
          open
          size="lg"
          title={`${selected.code} · ${selected.title}`}
          description={t("requisites.logic")}
          onClose={() => setSelectedId(null)}
          footer={
            <Button
              as={Link}
              variant="secondary"
              iconEnd="arrow_forward"
              to={offeringPath(selected.course_id)}
            >
              {t("requisites.offeringDetails")}
            </Button>
          }
        >
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Status group="eligibility" value={selected.eligibility} />
              <Status group="plan_status" value={selected.plan_status} />
            </div>
            {selected.requisite_groups.length ? (
              <div className="space-y-3">
                {selected.requisite_groups.map((group) => (
                  <section
                    key={group.group_number}
                    className="space-y-2 rounded-lg bg-surface-container-low p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-medium text-on-surface">
                        {t("requisites.group", { number: formatNumber(group.group_number) })}
                      </h3>
                      <Requirement met={group.satisfied} />
                    </div>
                    <ul className="space-y-2">
                      {group.requirements.map((row, index) => (
                        <li key={row.requisite_id ?? index} className="text-body-md">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-on-surface">
                              <RequirementLabel row={row} />
                            </span>
                            <Requirement met={row.met} />
                          </div>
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
              <p className="text-on-surface-variant">{t("requisites.none")}</p>
            )}
          </div>
        </Dialog>
      )}
    </div>
  );
}

function Requirement({ met }) {
  const { t } = useTranslation("studentCourses");
  const state = met == null ? "unknown" : met ? "met" : "unmet";
  const tone = { met: "success", unmet: "danger", unknown: "warning" }[state];
  return <Badge tone={tone}>{t(`requisites.${state}`)}</Badge>;
}

function RequirementLabel({ row }) {
  const { t } = useTranslation("studentCourses");
  switch (row.requisite_type) {
    case "course":
      return <bdi>{row.required_course_code ?? "—"}</bdi>;
    case "credits":
      return t("requisites.credits", { value: formatNumber(row.min_credits_passed) });
    case "standing":
      return t("requisites.standing", {
        level: t(`standing.${row.standing_level}`, { defaultValue: row.standing_level ?? "—" }),
      });
    case "placement":
      return t("requisites.placement", { code: row.placement_code ?? "—" });
    default:
      return row.required_course_code ?? row.placement_code ?? "—";
  }
}
