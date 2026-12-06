import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  Dialog,
  EmptyState,
  Field,
  SearchInput,
  Select,
  PageHeader,
  Pagination,
  StatCard,
} from "@/components/ui";
import { PageLoader } from "@/components/common/PageLoader";
import { useListParams } from "@/hooks/useListParams";
import { getStudyPlanTemplate, listStudyPlanBaseline } from "@/services/api/coordinator/studyPlans";
import { formatNumber } from "@/utils/format";
const BYLAW_CODES = ["old_cs", "bylaw_2025"];
function ForecastState({ pending, error, retry, empty = "noRun" }) {
  const { t } = useTranslation("coordinatorStudyPlanBaseline");
  if (pending) return <PageLoader />;
  return (
    <EmptyState
      icon={error ? "error" : "search_off"}
      title={t(
        error?.code === "FORECAST_PROPOSAL_UNAVAILABLE"
          ? "proposalUnavailable"
          : error
            ? "loadError"
            : empty,
      )}
      action={
        error &&
        error.code !== "FORECAST_PROPOSAL_UNAVAILABLE" && (
          <Button variant="secondary" onClick={retry}>
            {t("retry")}
          </Button>
        )
      }
    />
  );
}

function ManagementFilter({ label, value, onChange, options, all }) {
  return (
    <Field label={label}>
      {(props) => (
        <Select
          {...props}
          value={value ?? ""}
          onChange={(event) => onChange(event.target.value)}
          options={all ? [{ value: "", label: all }, ...options] : options}
        />
      )}
    </Field>
  );
}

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

function ManagementSearch({ value, onChange }) {
  const { t } = useTranslation("coordinatorStudyPlanBaseline");
  return (
    <SearchInput
      aria-label={t("search")}
      placeholder={t("search")}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

function InspectButton({ onClick }) {
  const { t } = useTranslation("coordinatorStudyPlanBaseline");
  return (
    <Button variant="ghost" size="sm" icon="visibility" onClick={onClick}>
      {t("inspect")}
    </Button>
  );
}

export default function StudyPlanBaselinePage() {
  const { t } = useTranslation("coordinatorStudyPlanBaseline");
  const { params, setParam, setPage, reset } = useListParams();
  const [, setSearchParams] = useSearchParams();
  function selectTemplate(id) {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (id) next.set("templateId", id);
        else next.delete("templateId");
        return next;
      },
      { replace: true },
    );
  }
  const { q, program, track, bylaw, templateId, page } = params;
  const page_size = 10;
  const query = useQuery({
    queryKey: ["coordinator", "study-plan-baseline"],
    queryFn: listStudyPlanBaseline,
  });
  const detail = useQuery({
    queryKey: ["coordinator", "study-plan-template", templateId],
    enabled: Boolean(templateId),
    queryFn: () => getStudyPlanTemplate(encodeURIComponent(templateId)),
  });
  const rows = query.data?.items ?? [];
  const filtered = rows.filter(
    (row) =>
      (!program || String(row.program_id) === program) &&
      (!track || String(row.track_id) === track) &&
      (!bylaw || row.bylaw_code === bylaw) &&
      `${row.source_sheet ?? ""} ${row.track_name ?? ""} ${row.track_code ?? ""}`
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const current = Math.min(page, Math.max(1, Math.ceil(filtered.length / page_size)));
  const programs = [
    ...new Map(
      rows
        .filter((row) => row.program_id != null)
        .map((row) => [
          row.program_id,
          row.program_code ?? t("programNumber", { id: formatNumber(row.program_id) }),
        ]),
    ).entries(),
  ];
  const tracks = [
    ...new Map(
      rows
        .filter((row) => row.track_id != null && (!program || String(row.program_id) === program))
        .map((row) => [
          row.track_id,
          row.track_name ?? row.track_code ?? formatNumber(row.track_id),
        ]),
    ).entries(),
  ];
  const columns = [
    {
      key: "sheet",
      header: t("sheet"),
      render: (row) => (
        <>
          <strong>{row.source_sheet ?? "—"}</strong>
          <small className="block">{row.source_reference}</small>
        </>
      ),
    },
    { key: "track", header: t("track"), render: (row) => row.track_name ?? row.track_code ?? "—" },
    {
      key: "english",
      header: t("englishPath"),
      render: (row) =>
        row.english_path
          ? t(`englishPaths.${row.english_path}`, { defaultValue: row.english_path })
          : "—",
    },
    {
      key: "math",
      header: t("mathPath"),
      render: (row) =>
        row.math_path ? t(`mathPaths.${row.math_path}`, { defaultValue: row.math_path }) : "—",
    },
    {
      key: "terms",
      header: t("termsUsed"),
      render: (row) =>
        row.term_types_used
          ?.map((type) => t(`terms.${type}`, { defaultValue: type }))
          .join(" · ") || "—",
    },
    {
      key: "matched",
      header: t("matchedStudents"),
      render: (row) => formatNumber(row.matched_student_count),
    },
    {
      key: "status",
      header: t("status"),
      render: (row) => (
        <Badge tone={row.status === "complete" ? "success" : "warning"}>
          {row.status === "complete" ? t("complete") : t("partial")}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: t("actions"),
      render: (row) => <InspectButton onClick={() => selectTemplate(row.id)} />,
    },
  ];
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title={t("plansTitle")}
        description={t("plansIntro")}
        meta={<Badge>{t("readOnly")}</Badge>}
      />
      {query.isPending || query.isError ? (
        <ForecastState pending={query.isPending} error={query.error} retry={query.refetch} />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard
              icon="view_list"
              label={t("templates")}
              value={formatNumber(query.data.total)}
            />
            <StatCard
              icon="person_off"
              label={t("missingTemplates")}
              value={formatNumber(query.data.students_without_template)}
            />
            <StatCard
              icon="school"
              label={t("newBylawWithoutSheet")}
              value={formatNumber(query.data.students_2025_without_sheet)}
            />
          </div>
          <Card className="min-w-0">
            <CardHeader
              title={t("templateCoverage")}
              actions={
                <Button variant="ghost" onClick={reset}>
                  {t("clearFilters")}
                </Button>
              }
            />
            <div className="grid items-end gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
              <ManagementSearch value={q} onChange={(value) => setParam("q", value)} />
              <ManagementFilter
                label={t("bylaw")}
                all={t("allBylaws")}
                value={bylaw}
                onChange={(value) => setParam("bylaw", value)}
                options={BYLAW_CODES.map((value) => ({ value, label: t(`bylaws.${value}`) }))}
              />
              <ManagementFilter
                label={t("program")}
                all={t("all")}
                value={program}
                onChange={(value) => setParam("program", value)}
                options={programs.map(([value, name]) => ({ value, label: name }))}
              />
              <ManagementFilter
                label={t("track")}
                all={t("all")}
                value={track}
                onChange={(value) => setParam("track", value)}
                options={tracks.map(([value, name]) => ({ value, label: name }))}
              />
            </div>
            <DataTable
              columns={columns}
              rows={filtered.slice((current - 1) * page_size, current * page_size)}
              getRowId={(row) => row.id}
              minWidth={820}
              caption={t("templateCoverage")}
              empty={t(bylaw === "bylaw_2025" ? "no2025Templates" : "noTemplates")}
            />
            <Pagination
              page={current}
              pageSize={page_size}
              total={filtered.length}
              onPageChange={setPage}
            />
          </Card>
          {query.data.data_gaps?.length > 0 && (
            <Alert tone="policy" title={t("sheetValidation")}>
              <ul className="list-disc space-y-1 ps-5">
                {query.data.data_gaps.map((gap) => (
                  <li key={gap.id}>{gap.description}</li>
                ))}
              </ul>
            </Alert>
          )}
        </>
      )}
      {templateId && (
        <Dialog
          open
          size="lg"
          onClose={() => selectTemplate("")}
          title={detail.data?.source_sheet ?? t("slots")}
        >
          {detail.isPending || detail.isError ? (
            <ForecastState
              pending={detail.isPending}
              error={detail.error?.status !== 404 && detail.error}
              empty="recordNotFound"
              retry={detail.refetch}
            />
          ) : (
            <TemplateSlots template={detail.data} />
          )}
        </Dialog>
      )}
    </div>
  );
}

function TemplateSlots({ template }) {
  const { t } = useTranslation("coordinatorStudyPlanBaseline");
  const bySemester = new Map();
  for (const slot of template.slots ?? []) {
    const key = JSON.stringify([slot.study_year, slot.term_type]);
    if (!bySemester.has(key)) bySemester.set(key, []);
    bySemester.get(key).push(slot);
  }
  return (
    <div className="space-y-4">
      <RecordDetails
        fields={[
          [t("track"), template.track_name],
          [t("source"), template.source_reference],
          [t("slots"), formatNumber(template.slot_count)],
          [t("credits"), formatNumber(template.total_credits)],
        ]}
      />
      {template.unreadable_regions?.length > 0 && (
        <Alert tone="warning">{t("unreadableSheet")}</Alert>
      )}
      {!bySemester.size && <p>{t("noSlots")}</p>}
      {[...bySemester].map(([key, slots]) => {
        const [year, term] = JSON.parse(key);
        return (
          <details key={key} open className="rounded-lg border border-outline-variant p-3">
            <summary className="cursor-pointer font-medium">
              {t("studySemester", {
                year: formatNumber(year),
                term: t(`terms.${term}`, { defaultValue: term ?? "—" }),
              })}
            </summary>
            <ol className="mt-3 space-y-2">
              {slots.map((row) => (
                <li key={row.id} className="rounded bg-surface-container-low p-2">
                  <bdi className="me-2">{formatNumber(row.position)}</bdi>
                  {row.course ? (
                    <>
                      <bdi>{row.course.code}</bdi> · {row.course.title}
                    </>
                  ) : row.elective_pool ? (
                    <>
                      {row.elective_pool.name} ·{" "}
                      {t("chooseCourses", { count: formatNumber(row.elective_pool.choose_count) })}
                      <ul className="ps-6">
                        {row.elective_pool.courses.filter(Boolean).map((course) => (
                          <li key={course.code}>
                            <bdi>{course.code}</bdi> · {course.title}
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    t("unavailableSlot")
                  )}
                  {row.source_reference && (
                    <small className="block text-on-surface-variant">{row.source_reference}</small>
                  )}
                </li>
              ))}
            </ol>
          </details>
        );
      })}
    </div>
  );
}
