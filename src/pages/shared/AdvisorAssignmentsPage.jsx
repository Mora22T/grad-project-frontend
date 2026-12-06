import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  ErrorState,
  Field,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  Tabs,
} from "@/components/ui";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useListParams } from "@/hooks/useListParams";
import { useToast } from "@/hooks/useToast";
import { advisorAssignmentsApi } from "@/services/api/shared/advisorAssignments";
import { formatDate, formatNumber } from "@/utils/format";
import { cn } from "@/utils/cn";

const KEY = ["advisor-assignments"];
const PAGE_SIZE = 25;

/**
 * Advisor assignment for coordinators and admins: pick students, give them to an advisor,
 * move them between advisors or remove them. One advisor per student.
 */
export default function AdvisorAssignmentsPage() {
  const { t } = useTranslation("advisorAssignments");
  const toast = useToast();
  const queryClient = useQueryClient();
  const { params, setParam, setPage } = useListParams(
    { view: "all", bylaw_code: "" },
    { pageSize: PAGE_SIZE },
  );
  const q = useDebouncedValue(params.q);
  const [selected, setSelected] = useState(() => new Set());
  const [target, setTarget] = useState("");

  const advisors = useQuery({
    queryKey: [...KEY, "advisors"],
    queryFn: advisorAssignmentsApi.advisors,
  });
  const request = {
    q: q || undefined,
    bylaw_code: params.bylaw_code || undefined,
    unassigned: params.view === "unassigned" ? "true" : undefined,
    assigned: params.view === "assigned" ? "true" : undefined,
    advisor_id: /^\d+$/.test(params.view) ? Number(params.view) : undefined,
    page: params.page,
    page_size: PAGE_SIZE,
  };
  const students = useQuery({
    queryKey: [...KEY, "students", request],
    queryFn: () => advisorAssignmentsApi.students(request),
    placeholderData: (previous) => previous,
  });

  const done = (message) => {
    toast.success(message);
    setSelected(new Set());
    queryClient.invalidateQueries({ queryKey: KEY });
  };
  const failed = (error) => toast.error(error.message);
  const assign = useMutation({
    mutationFn: () => advisorAssignmentsApi.assign(Number(target), [...selected]),
    onSuccess: (r) =>
      done(t("assigned", { added: formatNumber(r.added), moved: formatNumber(r.moved) })),
    onError: failed,
  });
  const unassign = useMutation({
    mutationFn: () => advisorAssignmentsApi.unassign([...selected]),
    onSuccess: (r) => done(t("removed", { count: formatNumber(r.removed) })),
    onError: failed,
  });
  const busy = assign.isPending || unassign.isPending;

  const changeFilter = (key, value) => {
    setSelected(new Set());
    setParam(key, value);
  };
  const rows = students.data?.items ?? [];
  const pageIds = rows.map((row) => row.student_id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selected.has(id));
  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const togglePage = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      for (const id of pageIds) {
        if (allOnPage) next.delete(id);
        else next.add(id);
      }
      return next;
    });

  const advisorList = advisors.data?.items ?? [];
  const assignedCount = advisorList.reduce((sum, row) => sum + row.student_count, 0);
  const unassignedCount = advisors.data?.unassigned_student_count ?? 0;
  const counts = advisors.isSuccess
    ? { all: assignedCount + unassignedCount, assigned: assignedCount, unassigned: unassignedCount }
    : {};
  const advisorName = (row) => row.full_name ?? row.username;
  const columns = [
    {
      key: "select",
      header: (
        <input
          type="checkbox"
          aria-label={t("selectPage")}
          className="size-4 accent-[var(--color-primary)]"
          checked={allOnPage}
          onChange={togglePage}
        />
      ),
      render: (row) => (
        <input
          type="checkbox"
          aria-label={t("selectStudent", { id: row.university_id })}
          className="size-4 accent-[var(--color-primary)]"
          checked={selected.has(row.student_id)}
          onChange={() => toggle(row.student_id)}
        />
      ),
    },
    {
      key: "student",
      header: t("student"),
      render: (row) => (
        <>
          <bdi className="font-medium">{row.university_id}</bdi>
          {row.student_name && <span className="block text-body-sm">{row.student_name}</span>}
        </>
      ),
    },
    {
      key: "bylaw",
      header: t("bylaw"),
      render: (row) => <Badge tone="outline">{t(`bylaws.${row.bylaw_code}`)}</Badge>,
    },
    {
      key: "cohort",
      header: t("cohort"),
      render: (row) => formatNumber(row.cohort_year, { useGrouping: false }),
    },
    {
      key: "advisor",
      header: t("advisor"),
      render: (row) =>
        row.advisor_id ? (
          <span>{row.advisor_name ?? row.advisor_username}</span>
        ) : (
          <Badge tone="warning">{t("unassigned")}</Badge>
        ),
    },
    {
      key: "assigned",
      header: t("assignedAt"),
      render: (row) => (row.assigned_at ? formatDate(row.assigned_at) : "—"),
    },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader title={t("title")} description={t("intro")} />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(15rem,1fr)_minmax(0,3fr)]">
        <Card className="min-w-0">
          <CardHeader title={t("advisors")} subtitle={t("advisorsHint")} />
          {advisors.isError ? (
            <ErrorState error={advisors.error} onRetry={advisors.refetch} />
          ) : (
            <ul className="space-y-1 p-3">
              {[
                { view: "all", label: t("allStudents"), count: null },
                {
                  view: "unassigned",
                  label: t("unassigned"),
                  count: advisors.data?.unassigned_student_count,
                },
                ...advisorList.map((row) => ({
                  view: String(row.id),
                  label: advisorName(row),
                  sub: row.staff_code ?? row.username,
                  count: row.student_count,
                })),
              ].map((item) => (
                <li key={item.view}>
                  <button
                    type="button"
                    onClick={() => changeFilter("view", item.view)}
                    aria-pressed={params.view === item.view}
                    className={cn(
                      "pressable flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-start",
                      params.view === item.view
                        ? "bg-primary-container text-on-primary"
                        : "hover:bg-surface-container-low",
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{item.label}</span>
                      {item.sub && <small className="block truncate opacity-75">{item.sub}</small>}
                    </span>
                    {item.count != null && (
                      <span className="text-body-sm font-medium">{formatNumber(item.count)}</span>
                    )}
                  </button>
                </li>
              ))}
              {advisors.isSuccess && !advisorList.length && (
                <li className="p-3 text-body-sm text-on-surface-variant">{t("noAdvisors")}</li>
              )}
            </ul>
          )}
        </Card>

        <Card className="min-w-0">
          <CardHeader
            title={t("students")}
            subtitle={
              students.data && t("studentCount", { count: formatNumber(students.data.total) })
            }
          />
          <div className="px-4 pt-4">
            <Tabs
              label={t("assignmentFilter")}
              value={["all", "assigned", "unassigned"].includes(params.view) ? params.view : ""}
              onChange={(value) => changeFilter("view", value)}
              items={[
                { value: "all", label: t("filterAll"), count: counts.all },
                { value: "assigned", label: t("filterAssigned"), count: counts.assigned },
                { value: "unassigned", label: t("filterUnassigned"), count: counts.unassigned },
              ]}
            />
          </div>
          <div className="grid items-end gap-3 p-4 sm:grid-cols-2">
            <SearchInput
              aria-label={t("search")}
              placeholder={t("search")}
              value={params.q ?? ""}
              onChange={(event) => changeFilter("q", event.target.value)}
            />
            <Field label={t("bylaw")}>
              {(props) => (
                <Select
                  {...props}
                  value={params.bylaw_code}
                  onChange={(event) => changeFilter("bylaw_code", event.target.value)}
                  options={[
                    { value: "", label: t("allBylaws") },
                    { value: "old_cs", label: t("bylaws.old_cs") },
                    { value: "bylaw_2025", label: t("bylaws.bylaw_2025") },
                  ]}
                />
              )}
            </Field>
          </div>

          <div
            className={cn(
              "mx-4 mb-4 flex flex-wrap items-end gap-3 rounded-lg bg-surface-container-low p-3",
              !selected.size && "opacity-70",
            )}
          >
            <p className="me-auto self-center font-medium" aria-live="polite">
              {t("selected", { count: formatNumber(selected.size) })}
            </p>
            <Field label={t("assignTo")}>
              {(props) => (
                <Select
                  {...props}
                  value={target}
                  onChange={(event) => setTarget(event.target.value)}
                  options={[
                    { value: "", label: t("chooseAdvisor") },
                    ...advisorList.map((row) => ({
                      value: String(row.id),
                      label: advisorName(row),
                    })),
                  ]}
                />
              )}
            </Field>
            <Button
              icon="person_add"
              disabled={!selected.size || !target || busy}
              loading={assign.isPending}
              onClick={() => assign.mutate()}
            >
              {t("assign")}
            </Button>
            <Button
              variant="secondary"
              icon="person_remove"
              disabled={!selected.size || busy}
              loading={unassign.isPending}
              onClick={() => unassign.mutate()}
            >
              {t("unassign")}
            </Button>
          </div>

          {students.isError ? (
            <ErrorState error={students.error} onRetry={students.refetch} />
          ) : (
            <>
              <DataTable
                columns={columns}
                rows={rows}
                getRowId={(row) => row.student_id}
                loading={students.isPending}
                minWidth={720}
                caption={t("students")}
                empty={t("noStudents")}
              />
              {students.data && (
                <Pagination
                  page={students.data.page}
                  pageSize={students.data.page_size}
                  total={students.data.total}
                  onPageChange={(page) => {
                    setSelected(new Set());
                    setPage(page);
                  }}
                  className="border-t border-outline-variant/70"
                />
              )}
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
