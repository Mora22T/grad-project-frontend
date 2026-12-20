import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  Dialog,
  Field,
  Input,
  SearchInput,
  Select,
  PageHeader,
  Pagination,
  StatCard,
} from "@/components/ui";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { PageLoader } from "@/components/common/PageLoader";
import { useListParams } from "@/hooks/useListParams";
import { listDataGaps } from "@/services/api/coordinator/dataGaps";
import { formatDate, formatNumber } from "@/utils/format";
const SORTS = [
  "id",
  "gap_code",
  "category",
  "status",
  "affected_entity",
  "created_at",
  "updated_at",
];
const PAGE_SIZE = 10;
function RecordDetails({ fields }) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {fields.map(([label, value]) => (
        <div key={label} className="min-w-0 rounded-lg bg-surface-container-low p-3">
          <dt className="text-label-md text-on-surface-variant">{label}</dt>
          <dd className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{value ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function UnresolvedCasesPage() {
  const { t } = useTranslation("unresolvedCases");
  const { params, setParam, setPage, setSort, sort, reset } = useListParams(
    {},
    { pageSize: PAGE_SIZE },
  );
  const [selected, setSelected] = useState(null);
  const { q, category, severity, status, affected_entity, page } = params;
  const search = useDebouncedValue(q);
  const request = {
    q: search.trim() || undefined,
    category,
    severity,
    status,
    affected_entity,
    page: Math.max(1, page),
    page_size: PAGE_SIZE,
    sort: SORTS.includes(sort?.key) ? params.sort : "id",
  };
  const query = useQuery({
    queryKey: ["coordinator", "data-gaps", request],
    placeholderData: keepPreviousData,
    queryFn: () => listDataGaps(request),
  });
  const data = query.data;
  const field = (group, value) => (value ? t(`${group}.${value}`, { defaultValue: value }) : "—");
  const columns = [
    {
      key: "gap_code",
      sortable: true,
      header: t("case"),
      render: (row) => (
        <>
          <bdi className="block font-medium">{row.gap_code ?? formatNumber(row.id)}</bdi>
          <strong>{row.description ?? "—"}</strong>
          <small className="block text-on-surface-variant">
            {field("categories", row.category)}
          </small>
        </>
      ),
    },
    {
      key: "affected_entity",
      sortable: true,
      header: t("affected"),
      render: (row) => field("entities", row.affected_entity),
    },
    {
      key: "severity",
      header: t("severity"),
      render: (row) => (
        <Badge
          tone={
            row.severity === "high" ? "danger" : row.severity === "medium" ? "warning" : "neutral"
          }
        >
          {field("severities", row.severity)}
        </Badge>
      ),
    },
    {
      key: "effect",
      header: t("forecastEffect"),
      render: (row) => <span className="line-clamp-2">{row.notes ?? "—"}</span>,
    },
    {
      key: "status",
      sortable: true,
      header: t("status"),
      render: (row) => (
        <Badge tone={row.status === "resolved" ? "success" : "neutral"}>
          {field("gapStatuses", row.status)}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: t("actions"),
      render: (row) => (
        <Button variant="ghost" size="sm" icon="visibility" onClick={() => setSelected(row)}>
          {t("inspect")}
        </Button>
      ),
    },
  ];
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader title={t("gapsTitle")} description={t("gapsIntro")} />
      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard
              icon="fact_check"
              label={t("recordedCases")}
              value={formatNumber(
                data.open_count == null || data.resolved_count == null
                  ? null
                  : data.open_count + data.resolved_count,
              )}
            />
            <StatCard icon="flag" label={t("openCases")} value={formatNumber(data.open_count)} />
            <StatCard
              icon="verified"
              label={t("resolvedCases")}
              value={formatNumber(data.resolved_count)}
            />
          </div>
        </>
      )}
      <Card className="min-w-0">
        <CardHeader
          title={t("registry")}
          actions={
            <Button variant="ghost" onClick={reset}>
              {t("clearFilters")}
            </Button>
          }
        />
        <div className="grid items-end gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
          <SearchInput
            value={q}
            aria-label={t("search")}
            placeholder={t("search")}
            onChange={(event) => setParam("q", event.target.value)}
          />
          {["category", "affected_entity"].map((key) => (
            <Field key={key} label={t(key === "category" ? "category" : "affected")}>
              {(props) => (
                <Input
                  {...props}
                  value={params[key] ?? ""}
                  onChange={(event) => setParam(key, event.target.value)}
                />
              )}
            </Field>
          ))}
          {[
            ["status", "gapStatuses", ["open", "resolved"]],
            ["severity", "severities", ["high", "medium", "low"]],
          ].map(([key, group, values]) => (
            <Field key={key} label={t(key)}>
              {(props) => (
                <Select
                  {...props}
                  value={params[key] ?? ""}
                  onChange={(event) => setParam(key, event.target.value)}
                  options={[
                    { value: "", label: t("all") },
                    ...values.map((value) => ({ value, label: field(group, value) })),
                  ]}
                />
              )}
            </Field>
          ))}
          <Field label={t("sort")}>
            {(props) => (
              <Select
                {...props}
                value={request.sort}
                onChange={(event) => setParam("sort", event.target.value)}
                options={SORTS.flatMap((key) => [
                  { value: key, label: t(`sortFields.${key}`) },
                  { value: `-${key}`, label: t("descending", { field: t(`sortFields.${key}`) }) },
                ])}
              />
            )}
          </Field>
        </div>
        {query.isPending ? (
          <PageLoader />
        ) : query.isError ? (
          <div className="p-4">
            <Alert
              tone="danger"
              actions={<Button onClick={() => query.refetch()}>{t("retry")}</Button>}
            >
              {t(query.error.status === 403 ? "forbidden" : "loadError")}
            </Alert>
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={data.items}
              sort={sort}
              onSortChange={setSort}
              getRowId={(row) => row.id}
              minWidth={820}
              caption={t("registry")}
              empty={t("noCases")}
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
      <Alert tone="policy" title={t("readOnly")}>
        {t("gapPolicy")}
      </Alert>
      {selected && (
        <Dialog
          open
          size="lg"
          title={t("caseDetails", { id: formatNumber(selected.id) })}
          onClose={() => setSelected(null)}
        >
          <p className="mb-4 font-medium">{selected.description ?? "—"}</p>
          <RecordDetails
            fields={[
              [t("category"), field("categories", selected.category)],
              [t("severity"), field("severities", selected.severity)],
              [t("status"), field("gapStatuses", selected.status)],
              [t("affected"), field("entities", selected.affected_entity)],
              [t("source"), selected.source_reference],
              [t("forecastEffect"), selected.notes],
              [t("timestamp"), formatDate(selected.updated_at ?? selected.created_at, "datetime")],
            ]}
          />
        </Dialog>
      )}
    </div>
  );
}
