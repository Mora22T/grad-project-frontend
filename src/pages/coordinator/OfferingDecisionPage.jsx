import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate, useSearchParams } from "react-router";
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
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  StatCard,
  Textarea,
} from "@/components/ui";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useListParams } from "@/hooks/useListParams";
import {
  listOfferingDecisions,
  saveOfferingDecision,
} from "@/services/api/coordinator/offeringDecisions";
import { getRunCourse } from "@/services/api/coordinator/forecastRuns";
import { listCoordinatorTerms } from "@/services/api/coordinator/terms";
import { readAssistantDraft } from "./assistantDraft";
import { formatDate, formatNumber, formatWhole } from "@/utils/format";
import { PageTabs } from "./PageTabs";
import { DECISION_TABS } from "./pageTabItems";

const COMPONENTS = ["lecture", "tutorial", "lab"];
const SORTS = [
  "course_code",
  "course_title",
  "bylaw_code",
  "predicted_headcount",
  "approved_by_name",
  "approved_at",
  "updated_at",
  "created_at",
];
const PAGE_SIZE = 10;
const decisionKey = (termId) => ["coordinator", "offering-decisions", termId];
const flagKey = (type) => `${type}_open`;
const countKey = (type) => `implied_${type}_sections`;
const positiveId = (value) =>
  /^[1-9]\d*$/.test(value ?? "") && Number.isSafeInteger(Number(value)) ? Number(value) : undefined;

function TermPicker({ termId, terms, onChange }) {
  const { t } = useTranslation("offeringDecisions");
  const [input, setInput] = useState(termId ?? "");
  if (terms?.length)
    return (
      <Field label={t("term")}>
        {(props) => (
          <Select
            {...props}
            value={termId ?? ""}
            onChange={(event) => onChange(event.target.value)}
            options={[
              { value: "", label: t("chooseTerm") },
              ...(termId && !terms.some((term) => term.id === termId)
                ? [{ value: termId, label: formatNumber(termId) }]
                : []),
              ...terms.map((term) => ({
                value: term.id,
                label: t("termLabel", {
                  season: t(`seasons.${term.term_type}`, { defaultValue: term.term_type }),
                  year: formatNumber(term.academic_year, { useGrouping: false }),
                }),
              })),
            ]}
          />
        )}
      </Field>
    );
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (positiveId(input)) onChange(input);
      }}
    >
      <Field label={t("termId")}>
        {(props) => (
          <Input
            {...props}
            inputMode="numeric"
            value={input}
            onChange={(event) => setInput(event.target.value)}
          />
        )}
      </Field>
      <Button type="submit" variant="secondary" disabled={!positiveId(input)}>
        {t("loadTerm")}
      </Button>
    </form>
  );
}

export default function OfferingDecisionPage() {
  const { t } = useTranslation("offeringDecisions");
  const { params, setParam, setPage } = useListParams(
    { sort: "course_code" },
    { pageSize: PAGE_SIZE },
  );
  const {
    termId: termParam,
    q,
    bylaw_code: bylaw,
    course_id: courseFilter,
    sort: rawSort,
    page,
  } = params;
  const location = useLocation();
  const navigate = useNavigate();
  const [assistantDraft] = useState(() => readAssistantDraft(location.state));
  const [editor, setEditor] = useState(() =>
    assistantDraft ? { record: null, assistant: assistantDraft } : null,
  );
  const [savedTerm, setSavedTerm] = useState(null);
  // Show the draft's term, and drop the router state so a reload or Back does not reopen it.
  useEffect(() => {
    if (!assistantDraft) return;
    const search = new URLSearchParams(location.search);
    search.set("termId", String(assistantDraft.termId));
    navigate({ search: `?${search}` }, { replace: true, state: null });
    // Runs once for the draft read on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const terms = useQuery({
    queryKey: ["coordinator", "terms"],
    queryFn: listCoordinatorTerms,
  });
  const termId = termParam ? positiveId(termParam) : terms.data?.planning_term_id;
  const search = useDebouncedValue(q);
  const sort = SORTS.includes(rawSort.replace(/^-/, "")) ? rawSort : "course_code";
  const filters = {
    termId,
    q: search.trim() || undefined,
    bylaw_code: bylaw || undefined,
    course_id: positiveId(courseFilter),
    sort,
    page: positiveId(page) ?? 1,
    page_size: PAGE_SIZE,
  };
  const query = useQuery({
    queryKey: [...decisionKey(termId), filters],
    enabled: Boolean(termId),
    queryFn: () => listOfferingDecisions(filters),
  });
  const data = query.data;
  const columns = [
    {
      key: "course_code",
      header: t("course"),
      render: (row) => (
        <>
          <bdi className="font-medium">{row.course_code ?? formatNumber(row.course_id)}</bdi>
          <span className="block text-body-sm text-on-surface-variant">{row.course_title}</span>
        </>
      ),
    },
    {
      key: "bylaw_code",
      header: t("bylaw"),
      render: (row) =>
        row.bylaw_code ? t(`bylaws.${row.bylaw_code}`, { defaultValue: row.bylaw_code }) : "—",
    },
    {
      key: "predicted_headcount",
      header: t("headcount"),
      align: "end",
      render: (row) => formatWhole(row.predicted_headcount),
    },
    {
      key: "sections",
      header: t("sections"),
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {COMPONENTS.map((type) => (
            <Badge key={type} tone="outline">
              {t(`components.${type}`)} · {formatNumber(row[countKey(type)])}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      key: "approval",
      header: t("approval"),
      render: (row) => (
        <>
          {row.approved_by_name ?? "—"}
          <small className="block text-on-surface-variant">
            {formatDate(row.approved_at, "datetime")}
          </small>
        </>
      ),
    },
    {
      key: "edit",
      header: t("actions"),
      render: (row) => (
        <Button
          variant="ghost"
          size="sm"
          icon="edit"
          aria-label={t("editCourse", { course: row.course_code ?? row.course_id })}
          onClick={() => setEditor({ record: row })}
        >
          {t("edit")}
        </Button>
      ),
    },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageTabs label="decisionTabs" items={DECISION_TABS} />
      <PageHeader
        title={t("title")}
        description={t("intro")}
        actions={
          <Button icon="add" disabled={!termId} onClick={() => setEditor({})}>
            {t("add")}
          </Button>
        }
      />
      <Card className="p-4">
        <TermPicker
          key={termId ?? ""}
          termId={termId}
          terms={terms.data?.items}
          onChange={(value) => {
            setSavedTerm(null);
            setParam("termId", value);
          }}
        />
      </Card>
      {termId && savedTerm === termId && (
        <div role="status">
          <Alert tone="success">{t("saved")}</Alert>
        </div>
      )}
      {!termId ? (
        <Alert tone="info">{t("termHelp")}</Alert>
      ) : (
        <Card className="min-w-0">
          <CardHeader title={t("register")} />
          <div className="grid items-end gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
            <SearchInput
              aria-label={t("search")}
              placeholder={t("search")}
              value={q}
              onChange={(event) => setParam("q", event.target.value)}
            />
            <Field label={t("bylaw")}>
              {(props) => (
                <Select
                  {...props}
                  value={bylaw ?? ""}
                  onChange={(event) => setParam("bylaw_code", event.target.value)}
                  options={[
                    { value: "", label: t("allBylaws") },
                    ...["old_cs", "bylaw_2025"].map((value) => ({
                      value,
                      label: t(`bylaws.${value}`),
                    })),
                  ]}
                />
              )}
            </Field>
            <Field label={t("courseFilter")}>
              {(props) => (
                <Input
                  {...props}
                  value={courseFilter ?? ""}
                  inputMode="numeric"
                  onChange={(event) => setParam("course_id", event.target.value)}
                />
              )}
            </Field>
            <Field label={t("sort")}>
              {(props) => (
                <Select
                  {...props}
                  value={sort}
                  onChange={(event) => setParam("sort", event.target.value)}
                  options={SORTS.flatMap((key) => [
                    { value: key, label: t("asc", { field: t(`sorts.${key}`) }) },
                    { value: `-${key}`, label: t("desc", { field: t(`sorts.${key}`) }) },
                  ])}
                />
              )}
            </Field>
          </div>
          {query.isError ? (
            <div className="p-4">
              <Alert
                tone="danger"
                actions={
                  <Button variant="secondary" onClick={() => query.refetch()}>
                    {t("retry")}
                  </Button>
                }
              >
                {t(query.error.status === 403 ? "forbidden" : "loadError")}
              </Alert>
            </div>
          ) : (
            <>
              <DataTable
                columns={columns}
                rows={data?.items ?? []}
                loading={query.isPending}
                caption={t("register")}
                empty={t("empty")}
                minWidth={820}
              />
              {data && (
                <Pagination
                  page={data.page}
                  pageSize={data.page_size}
                  total={data.total}
                  onPageChange={setPage}
                />
              )}
            </>
          )}
        </Card>
      )}
      <Alert tone="policy" title={t("governance")}>
        {t("policy")}
      </Alert>
      {editor && termId && (
        <DecisionDialog
          key={termId}
          termId={termId}
          record={editor.record}
          assistant={editor.assistant}
          onClose={() => setEditor(null)}
          onSaved={() => {
            setEditor((current) => (current === editor ? null : current));
            setSavedTerm(termId);
          }}
        />
      )}
    </div>
  );
}

function DecisionDialog({ termId, record, assistant, onClose, onSaved }) {
  const { t } = useTranslation("offeringDecisions");
  const [input, setInput] = useState("");
  const [courseId, setCourseId] = useState(positiveId(record?.course_id) ?? assistant?.courseId);
  const lookup = useQuery({
    queryKey: [...decisionKey(termId), "course", courseId],
    enabled: Boolean(courseId && !record),
    queryFn: () => listOfferingDecisions({ termId, course_id: courseId, page: 1, page_size: 1 }),
  });

  return (
    <Dialog
      open
      size="lg"
      title={record?.course_code ? t("editorTitle", { course: record.course_code }) : t("title")}
      onClose={onClose}
    >
      {!courseId ? (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            setCourseId(positiveId(input));
          }}
        >
          <Field required label={t("courseId")}>
            {(props) => (
              <Input
                {...props}
                inputMode="numeric"
                value={input}
                onChange={(event) => setInput(event.target.value)}
              />
            )}
          </Field>
          <Button type="submit" variant="secondary" disabled={!positiveId(input)}>
            {t("loadCourse")}
          </Button>
        </form>
      ) : !record && lookup.isPending ? (
        <p role="status">{t("loading")}</p>
      ) : !record && lookup.isError ? (
        <Alert
          tone="danger"
          actions={
            <Button variant="secondary" onClick={() => lookup.refetch()}>
              {t("retry")}
            </Button>
          }
        >
          {t(lookup.error.status === 403 ? "forbidden" : "loadError")}
        </Alert>
      ) : (
        <DecisionEditor
          termId={termId}
          courseId={courseId}
          record={record ?? lookup.data?.items[0]}
          assistant={assistant}
          onClose={onClose}
          onSaved={onSaved}
        />
      )}
    </Dialog>
  );
}

function DecisionEditor({ termId, courseId, record, assistant, onClose, onSaved }) {
  const { t } = useTranslation("offeringDecisions");
  const client = useQueryClient();
  const [draft, setDraft] = useState(() => assistant?.flags ?? {});
  const [notes, setNotes] = useState(assistant?.notes ?? record?.decision_notes ?? "");
  const [attempted, setAttempted] = useState(false);
  // The run the coordinator is viewing (the navigation keeps ?runId): the decision is compared with that
  // run's forecast row, not with whichever run is newest. Only used when the run is for this term.
  const runId = useSearchParams()[0].get("runId");
  const runCourse = useQuery({
    queryKey: ["coordinator", "run-course", runId, courseId],
    enabled: Boolean(runId && courseId),
    queryFn: () => getRunCourse(runId, courseId),
    retry: false,
  });
  const runRowId =
    runCourse.data && Number(runCourse.data.academic_term_id) === Number(termId)
      ? runCourse.data.offering_forecast_id
      : undefined;
  const supported = record?.components?.length ? record.components : COMPONENTS;
  const values = Object.fromEntries(
    COMPONENTS.map((type) => {
      const key = flagKey(type);
      return [
        key,
        supported.includes(type)
          ? Object.hasOwn(draft, key)
            ? draft[key]
            : (record?.[key] ?? null)
          : null,
      ];
    }),
  );
  const differs = COMPONENTS.some((type) => {
    const implied = record?.[countKey(type)];
    const flag = values[flagKey(type)];
    return implied != null && flag != null && flag !== Number(implied) > 0;
  });
  const mutation = useMutation({
    mutationFn: saveOfferingDecision,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: decisionKey(termId) });
      onSaved();
    },
  });
  const notesHint =
    differs || mutation.error?.details?.fields?.decision_notes === "required_when_differs";
  const notesError = notesHint && !notes.trim() && (attempted || mutation.isError);

  function submit(event) {
    event.preventDefault();
    setAttempted(true);
    if ((notesHint && !notes.trim()) || mutation.isPending || (runId && runCourse.isPending)) return;
    mutation.mutate({
      course_id: courseId,
      academic_term_id: termId,
      offering_forecast_id: runRowId,
      ...values,
      ...(notes.trim() && { decision_notes: notes.trim() }),
    });
  }

  return (
    <form className="space-y-5" onSubmit={submit} noValidate>
      {assistant && (
        <Alert tone="info" title={t("assistantDraftTitle")}>
          {t("assistantDraft")}
        </Alert>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <StatCard
          label={t("course")}
          value={record?.course_code ?? formatNumber(courseId)}
          hint={record?.course_title}
        />
        <StatCard label={t("headcount")} value={formatWhole(record?.predicted_headcount)} />
      </div>
      <section aria-label={t("provisioning")} className="space-y-3">
        <h3 className="font-serif text-headline-sm font-medium">{t("provisioning")}</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          {COMPONENTS.map((type) => {
            const key = flagKey(type);
            return (
              <fieldset
                key={type}
                disabled={mutation.isPending || !supported.includes(type)}
                className="space-y-2 rounded-lg border border-outline-variant bg-surface-container-low p-3"
              >
                <legend className="px-1 font-medium">{t(`components.${type}`)}</legend>
                <p className="text-body-sm">
                  {t("implied", { value: formatNumber(record?.[countKey(type)]) })}
                </p>
                {supported.includes(type) ? (
                  [true, false, null].map((value) => (
                    <label key={String(value)} className="flex items-center gap-2 text-body-sm">
                      <input
                        type="radio"
                        className="size-4 accent-primary"
                        name={key}
                        checked={values[key] === value}
                        onChange={() => {
                          mutation.reset();
                          setDraft({ ...draft, [key]: value });
                        }}
                      />
                      {t(value === null ? "undecided" : value ? "open" : "closed")}
                    </label>
                  ))
                ) : (
                  <p className="text-body-sm text-on-surface-variant">{t("noComponent")}</p>
                )}
                {mutation.error?.details?.fields?.[key] && (
                  <p className="text-body-sm text-error">{t("invalidComponent")}</p>
                )}
              </fieldset>
            );
          })}
        </div>
      </section>
      <Field
        label={t("notes")}
        required={notesHint}
        hint={t("notesHint")}
        error={notesError ? t("notesRequired") : undefined}
      >
        {(props) => (
          <Textarea
            {...props}
            disabled={mutation.isPending}
            value={notes}
            onChange={(event) => {
              setNotes(event.target.value);
            }}
          />
        )}
      </Field>
      {mutation.isError && !notesError && (
        <Alert tone="danger">
          {t(
            mutation.error.status === 403
              ? "forbidden"
              : mutation.error.details?.fields?.course_id
                ? "invalidCourse"
                : "saveError",
          )}
        </Alert>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" disabled={mutation.isPending} onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button type="submit" icon="save" loading={mutation.isPending}>
          {t("save")}
        </Button>
      </div>
    </form>
  );
}
