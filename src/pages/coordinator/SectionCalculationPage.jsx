import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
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
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  StatCard,
} from "@/components/ui";
import { getRunCourseSections, listRunSections } from "@/services/api/coordinator/sections";
import { formatNumber } from "@/utils/format";
import { ForecastState, RunFields } from "./ForecastControls";
import {
  allPages,
  bylawTotals,
  BYLAW_CODES,
  COMPONENTS,
  downloadForecastCsv,
  useForecastContext,
} from "./forecastData";

const PAGE_SIZE = 10;
const formatHeadcount = (value) =>
  formatNumber(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function SectionTable({ row }) {
  const { t } = useTranslation("sectionCalculation");
  const columns = [
    {
      key: "component",
      header: t("component"),
      render: (item) => t(`components.${item.component_type}`),
    },
    {
      key: "capacity",
      header: t("capacity"),
      render: (item) => formatNumber(item.exists ? item.class_size : null),
    },
    {
      key: "demand",
      header: t("componentDemand"),
      render: (item) =>
        formatNumber(item.exists ? row.sized_on : null, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }),
    },
    {
      key: "formula",
      header: t("formula"),
      render: (item) =>
        item.exists && item.class_size > 0 && row.sized_on != null ? (
          <bdi>
            ⌈{formatNumber(row.sized_on)} / {formatNumber(item.class_size)}⌉
          </bdi>
        ) : (
          "—"
        ),
    },
    {
      key: "sections",
      header: t("implied"),
      render: (item) => formatNumber(item.exists ? item.implied_sections : null),
    },
    {
      key: "status",
      header: t("status"),
      render: (item) =>
        t(
          !item.exists
            ? "noComponent"
            : item.implied_sections == null
              ? "unavailable"
              : "calculated",
        ),
    },
  ];
  return (
    <div className="flex flex-col gap-3">
      <DataTable
        columns={columns}
        rows={row.components}
        getRowId={(item) => item.component_type}
        minWidth={530}
        caption={t("sections")}
      />
      {row.sizing_level != null && (
        <p className="text-body-sm text-on-surface-variant">
          {t("sizedDetailLevel", {
            sized: formatNumber(Math.round(Number(row.sized_on))),
            level: t(`levels.${row.sizing_level}`),
            mean: formatNumber(Math.round(Number(row.predicted_headcount))),
          })}
        </p>
      )}
    </div>
  );
}

export default function SectionCalculationPage() {
  const { t } = useTranslation("sectionCalculation");
  const context = useForecastContext();
  const { run, runId, termId, courseId } = context;
  const complete = run?.status === "completed";
  const rows = useQuery({
    queryKey: ["coordinator", "sections", runId],
    enabled: complete,
    queryFn: () => allPages((page) => listRunSections(runId, page)),
  });
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader title={t("sections")} description={t("sectionsIntro")} />
      <Card className="p-4">
        <RunFields context={context} />
      </Card>
      <Alert tone="info">{t("synthetic")}</Alert>
      {context.pending || context.error ? (
        <ForecastState {...context} />
      ) : !run ? (
        <ForecastState empty={context.requestedRun ? "runNotFound" : "noRun"} />
      ) : !complete ? (
        <Alert tone={run.status === "failed" ? "danger" : "info"}>
          {t(run.status === "failed" ? "runFailed" : "resultsPending")}
        </Alert>
      ) : rows.isPending || rows.isError ? (
        <ForecastState pending={rows.isPending} error={rows.error} retry={rows.refetch} />
      ) : (
        <MatrixResults
          key={runId}
          rows={rows.data}
          courseId={courseId}
          runId={runId}
          selectCourse={(id) => context.setContext({ termId, runId, ...(id && { courseId: id }) })}
        />
      )}
    </div>
  );
}

function MatrixResults({ rows, courseId, runId, selectCourse }) {
  const { t } = useTranslation("sectionCalculation");
  const [search, setSearch] = useState("");
  const [bylaw, setBylaw] = useState("");
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);
  const filtered = rows.filter(
    (row) =>
      `${row.course_code} ${row.course_title}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()) &&
      (!bylaw || row.bylaw_code === bylaw) &&
      (!filter || row.has_components === (filter === "available")),
  );
  const selected = courseId ? rows.find((row) => String(row.course_id) === courseId) : null;
  const detail = useQuery({
    queryKey: ["coordinator", "section", runId, courseId],
    enabled: Boolean(selected),
    queryFn: () => getRunCourseSections(runId, courseId),
  });
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
  const bylawName = (code) => t(`bylaws.${code}`, { defaultValue: t("unknown") });
  const count = (row, type) =>
    row.components.find((entry) => entry.component_type === type && entry.exists)?.implied_sections;
  const columns = [
    {
      key: "course",
      header: t("course"),
      render: (row) => (
        <Button
          variant="ghost"
          className="h-auto whitespace-normal text-start"
          onClick={() => selectCourse(row.course_id)}
        >
          <span>
            <bdi>{row.course_code}</bdi>
            <span className="block text-on-surface-variant">{row.course_title}</span>
          </span>
        </Button>
      ),
    },
    {
      key: "bylaw",
      header: t("bylaw"),
      render: (row) => <Badge tone="outline">{bylawName(row.bylaw_code)}</Badge>,
    },
    {
      key: "headcount",
      header: t("headcount"),
      render: (row) => formatHeadcount(row.predicted_headcount),
    },
    {
      key: "sizedOn",
      header: t("sizedOn"),
      render: (row) => (row.sizing_level == null ? "—" : formatNumber(Math.round(Number(row.sized_on)))),
    },
    ...COMPONENTS.map((type) => ({
      key: type,
      header: t(`components.${type}`),
      render: (row) => formatNumber(count(row, type)),
    })),
    {
      key: "status",
      header: t("status"),
      render: (row) => (
        <Badge tone={row.is_incomplete ? "warning" : "success"}>
          {t(row.is_incomplete ? "incomplete" : "complete")}
        </Badge>
      ),
    },
  ];
  function exportRows() {
    downloadForecastCsv("section-calculations", [
      [
        t("course"),
        t("bylaw"),
        t("headcount"),
        t("sizedOn"),
        ...COMPONENTS.map((type) => t(`components.${type}`)),
      ],
      ...filtered.map((row) => [
        row.course_code,
        bylawName(row.bylaw_code),
        row.predicted_headcount,
        row.sizing_level == null ? null : row.sized_on,
        ...COMPONENTS.map((type) => count(row, type)),
      ]),
    ]);
  }
  return (
    <>
      <Alert tone="policy" title={t("calculationPolicy")}>
        {t("calculationNote")}
      </Alert>
      {rows.some((row) => row.sizing_level != null) && (
        <Alert tone="info">{t("sizedNote")}</Alert>
      )}
      {filtered.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {bylawTotals(filtered).map(({ bylaw: code, headcount }) => (
            <StatCard
              key={code}
              label={bylawName(code)}
              value={formatHeadcount(headcount)}
              hint={t("headcount")}
            />
          ))}
        </div>
      )}
      <Card className="min-w-0">
        <CardHeader
          title={t("sectionMatrix")}
          actions={
            <Button
              disabled={!filtered.length}
              variant="secondary"
              icon="download"
              onClick={exportRows}
            >
              {t("export")}
            </Button>
          }
        />
        <div className="grid items-end gap-3 p-4 sm:grid-cols-3">
          <SearchInput
            aria-label={t("search")}
            placeholder={t("search")}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
          <Field label={t("bylaw")}>
            {(props) => (
              <Select
                {...props}
                value={bylaw}
                onChange={(event) => {
                  setBylaw(event.target.value);
                  setPage(1);
                }}
                options={[
                  { value: "", label: t("allBylaws") },
                  ...BYLAW_CODES.map((value) => ({ value, label: bylawName(value) })),
                ]}
              />
            )}
          </Field>
          <Field label={t("component")}>
            {(props) => (
              <Select
                {...props}
                value={filter}
                onChange={(event) => {
                  setFilter(event.target.value);
                  setPage(1);
                }}
                options={[
                  { value: "", label: t("all") },
                  ...["available", "unavailable"].map((value) => ({ value, label: t(value) })),
                ]}
              />
            )}
          </Field>
        </div>
        <DataTable
          columns={columns}
          rows={filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)}
          getRowId={(row) => row.course_id}
          minWidth={700}
          caption={t("sectionMatrix")}
          empty={t("noMatching")}
        />
        <Pagination
          page={currentPage}
          pageSize={PAGE_SIZE}
          total={filtered.length}
          onPageChange={setPage}
        />
      </Card>
      {courseId && (
        <Dialog
          open
          size="lg"
          onClose={() => selectCourse()}
          title={
            selected ? t("courseSections", { code: selected.course_code }) : t("courseNotFound")
          }
        >
          {selected &&
            (detail.isPending || detail.isError ? (
              <ForecastState
                pending={detail.isPending}
                error={detail.error}
                retry={detail.refetch}
              />
            ) : (
              <SectionTable row={detail.data} />
            ))}
        </Dialog>
      )}
    </>
  );
}
