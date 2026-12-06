import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  Dialog,
  PageHeader,
  Pagination,
} from "@/components/ui";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useListParams } from "@/hooks/useListParams";
import { PATHS } from "@/routes/paths";
import { listDecisionHistory } from "@/services/api/coordinator/decisionHistory";
import { formatDate, formatNumber } from "@/utils/format";
import { ForecastState } from "./ForecastControls";
import { BYLAW_CODES, forecastUrl, useForecastTerms } from "./forecastData";
import { termName } from "./forecastLabels";
import {
  DecisionFlags,
  InspectButton,
  ManagementFilter,
  ManagementSearch,
  RecordDetails,
} from "./ManagementControls";
import { PageTabs } from "./PageTabs";
import { DECISION_TABS } from "./pageTabItems";

const paths = PATHS.coordinator;

export default function OfferingDecisionHistoryPage() {
  const { t } = useTranslation("coordinatorManagement");
  const { t: label } = useTranslation("coordinatorForecasts");
  const { params, setParam, setPage, reset } = useListParams();
  const { termId, courseId, action, actor, bylaw, q, page, page_size } = params;
  const search = useDebouncedValue(q);
  const terms = useForecastTerms();
  const filters = {
    termId,
    course_id: courseId,
    action,
    actor_name: actor,
    bylaw_code: bylaw,
    q: search,
    page,
    page_size,
  };
  const query = useQuery({
    queryKey: ["coordinator", "decision-history", filters],
    queryFn: () => listDecisionHistory(filters),
  });
  const rows = query.data?.items ?? [];
  const [selected, setSelectedEvent] = useState(null);
  const status = (row) =>
    t(
      [row.lecture_open, row.tutorial_open, row.lab_open].some((flag) => flag != null)
        ? "recorded"
        : "undecided",
    );
  const columns = [
    {
      key: "course",
      header: t("course"),
      render: (row) => (
        <>
          <bdi className="font-medium">{row.course_code ?? "—"}</bdi>
          <span className="block">{row.course_title}</span>
        </>
      ),
    },
    { key: "term", header: label("term"), render: (row) => termName(label, row) },
    {
      key: "flags",
      header: t("directive"),
      render: (row) => (
        <>
          <DecisionFlags row={row} />
          <small>{status(row)}</small>
        </>
      ),
    },
    { key: "approver", header: t("approver"), render: (row) => row.actor_name ?? "—" },
    {
      key: "date",
      header: t("timestamp"),
      render: (row) => formatDate(row.occurred_at, "datetime"),
    },
    {
      key: "notes",
      header: t("notes"),
      render: (row) => (
        <span className="line-clamp-2 max-w-48 [overflow-wrap:anywhere]">
          {row.decision_notes || "—"}
        </span>
      ),
    },
    {
      key: "actions",
      header: label("actions"),
      render: (row) => <InspectButton onClick={() => setSelectedEvent(row)} />,
    },
  ];
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageTabs label="decisionTabs" items={DECISION_TABS} />
      <PageHeader
        title={t("historyTitle")}
        description={t("historyIntro")}
        actions={
          <Button
            as={Link}
            variant="secondary"
            icon="assignment"
            to={forecastUrl(paths.decisions, { termId, courseId })}
          >
            {t("decisionTitle")}
          </Button>
        }
      />
      <Card className="min-w-0">
        <CardHeader
          title={t("auditTrail")}
          subtitle={courseId ? t("courseFilter", { id: courseId }) : undefined}
          actions={
            <Button variant="ghost" onClick={reset}>
              {t("clearFilters")}
            </Button>
          }
        />
        <div className="grid items-end gap-3 p-4 sm:grid-cols-2 xl:grid-cols-5">
          <ManagementSearch value={q} onChange={(value) => setParam("q", value)} />
          <ManagementFilter
            label={label("term")}
            all={label("all")}
            value={termId}
            onChange={(value) => setParam("termId", value)}
            options={(terms.data?.items ?? []).map((term) => ({
              value: term.id,
              label: termName(label, term),
            }))}
          />
          <ManagementFilter
            label={label("bylaw")}
            all={label("all")}
            value={bylaw}
            onChange={(value) => setParam("bylaw", value)}
            options={BYLAW_CODES.map((value) => ({ value, label: label(`bylaws.${value}`) }))}
          />
          <ManagementFilter
            label={t("event")}
            all={label("all")}
            value={action}
            onChange={(value) => setParam("action", value)}
            options={["created", "updated"].map((value) => ({
              value,
              label: t(`events.${value}`),
            }))}
          />
          <ManagementFilter
            label={t("approver")}
            all={label("all")}
            value={actor}
            onChange={(value) => setParam("actor", value)}
            options={(query.data?.approvers ?? []).map((value) => ({ value, label: value }))}
          />
        </div>
        {query.isPending || query.isError ? (
          <ForecastState pending={query.isPending} error={query.error} retry={query.refetch} />
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={rows}
              getRowId={(row) => row.id}
              minWidth={900}
              caption={t("auditTrail")}
              empty={t("noHistory")}
            />
            <Pagination
              page={page}
              pageSize={page_size}
              total={query.data.total}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>
      {selected && (
        <Dialog
          open
          size="lg"
          onClose={() => setSelectedEvent(null)}
          title={t("eventDetails", { code: selected.course_code ?? "—" })}
          footer={
            <Button
              as={Link}
              variant="secondary"
              to={forecastUrl(paths.decisions, {
                termId: selected.academic_term_id,
                courseId: selected.course_id,
              })}
            >
              {t("storedDecision")}
            </Button>
          }
        >
          <div className="space-y-4">
            <Badge>{t(`events.${selected.action}`, { defaultValue: label("unknown") })}</Badge>
            <DecisionFlags row={selected} />
            <RecordDetails
              fields={[
                [label("term"), termName(label, selected)],
                [t("approver"), selected.actor_name],
                [t("timestamp"), formatDate(selected.occurred_at, "datetime")],
                [label("status"), status(selected)],
                [t("decisionId"), formatNumber(selected.decision_id)],
                [t("notes"), selected.decision_notes],
              ]}
            />
          </div>
        </Dialog>
      )}
    </div>
  );
}
