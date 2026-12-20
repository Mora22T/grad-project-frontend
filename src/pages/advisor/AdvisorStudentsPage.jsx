import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Badge, Card, CardHeader, DataTable, PageHeader, Pagination } from "@/components/ui";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useListParams } from "@/hooks/useListParams";
import { advisorStudentsApi } from "@/services/api/advisor/students";
import { formatNumber } from "@/utils/format";
import {
  AdvisorFilter,
  AdvisorSearch,
  AdvisorState,
  AdvisorStatus,
  DegreeProgress,
} from "./AdvisorControls";
import {
  advisorUrl,
  BYLAWS,
  codeLabel,
  FLAGS,
  optionsFor,
  pageNumber,
  paths,
  STANDING,
} from "./advisorData";

const PAGE_SIZE = 5;

export default function AdvisorStudentsPage() {
  const { t } = useTranslation("advisor");
  const { params, setParam, setPage } = useListParams();
  const { termId, bylaw, standing, flag } = params;
  const q = useDebouncedValue(params.q);
  const page = pageNumber(params.page);
  const request = { q, bylaw, standing, flag, page, page_size: PAGE_SIZE };
  const query = useQuery({
    queryKey: ["advisor", "students", request],
    queryFn: () => advisorStudentsApi.list(request),
    // Keep the current rows on screen while the next page loads, instead of a loader.
    placeholderData: keepPreviousData,
  });
  const data = query.isError ? undefined : query.data;
  const columns = [
    {
      key: "name",
      header: t("student"),
      render: (row) => (
        <Link
          className="font-medium text-primary hover:underline"
          to={advisorUrl(paths.studentOverview, { studentId: row.id, termId })}
        >
          {row.full_name ?? row.university_id}
          {row.full_name && (
            <bdi className="block w-fit text-body-sm font-normal text-on-surface-variant">
              {row.university_id}
            </bdi>
          )}
        </Link>
      ),
    },
    {
      key: "program",
      header: t("programTrack"),
      render: (row) => (
        <>
          <bdi>{row.program_code ?? "—"}</bdi>
          <bdi className="ms-2">{row.track_code ?? "—"}</bdi>
          <small className="block text-on-surface-variant">
            {codeLabel(t, "bylaws", row.bylaw_code)}
          </small>
        </>
      ),
    },
    {
      key: "standing",
      header: t("academicStanding"),
      render: (row) => (
        <AdvisorStatus group="standing" value={row.standing ?? row.standing_status} />
      ),
    },
    {
      key: "gpa",
      header: t("cgpa"),
      render: (row) =>
        formatNumber(row.cgpa, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    },
    {
      key: "progress",
      header: t("degreeProgress"),
      render: (row) => <DegreeProgress row={row} compact />,
    },
    {
      key: "flags",
      header: t("attention"),
      render: (row) =>
        row.flags.length ? (
          <div className="flex flex-wrap gap-1">
            {row.flags.map((value) => (
              <Badge key={value} tone="warning">
                {codeLabel(t, "flags", value)}
              </Badge>
            ))}
          </div>
        ) : (
          "—"
        ),
    },
  ];
  const filters = [
    ["bylaw", "bylaw", "bylaws", BYLAWS],
    ["standing", "academicStanding", "standing", STANDING],
    ["flag", "attention", "flags", FLAGS],
  ];
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader title={t("students")} description={t("studentsIntro")} />
      <Card className="min-w-0">
        <CardHeader
          title={t("roster")}
          subtitle={data && t("recordCount", { count: formatNumber(data.total) })}
        />
        <div className="grid items-end gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
          <AdvisorSearch value={params.q} onChange={(value) => setParam("q", value)} />
          {filters.map(([key, label, group, values]) => (
            <AdvisorFilter
              key={key}
              label={t(label)}
              value={params[key]}
              onChange={(value) => setParam(key, value)}
              options={optionsFor(t, group, values)}
              all={t("all")}
            />
          ))}
        </div>
        {!data ? (
          <AdvisorState query={query} />
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={data.items}
              getRowId={(row) => row.id}
              caption={t("roster")}
              empty={t("noStudents")}
              minWidth={850}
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
    </div>
  );
}
