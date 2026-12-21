import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { listCoordinatorTerms } from "@/services/api/coordinator/terms";
import { listForecastRuns } from "@/services/api/coordinator/forecastRuns";

export const COMPONENTS = ["lecture", "tutorial", "lab"];

export function forecastUrl(path, { termId, runId, courseId } = {}) {
  const query = new URLSearchParams();
  if (termId) query.set("termId", termId);
  if (runId) query.set("runId", runId);
  if (courseId) query.set("courseId", courseId);
  return query.size ? `${path}?${query}` : path;
}

export function useForecastTerms(enabled) {
  return useQuery({ queryKey: ["coordinator", "terms"], queryFn: listCoordinatorTerms, enabled });
}

export async function allPages(fetchPage) {
  const first = await fetchPage({ page: 1, page_size: 100 });
  const items = [...first.items];
  const pageSize = first.page_size || 100;
  for (let page = 2; page <= Math.ceil(first.total / pageSize); page += 1) {
    const next = await fetchPage({ page, page_size: pageSize });
    items.push(...next.items);
  }
  return items;
}

export function useForecastRuns(termId, enabled) {
  return useQuery({
    queryKey: ["coordinator", "runs", termId],
    enabled: Boolean(termId && enabled),
    queryFn: async () => {
      const runs = await allPages((page) => listForecastRuns({ termId, ...page }));
      return runs.sort((a, b) => (b.started_at ?? "").localeCompare(a.started_at ?? ""));
    },
    refetchInterval: (query) =>
      query.state.data?.some(({ status }) => status === "running" || status === "pending")
        ? 5000
        : false,
  });
}

// The term to open when the URL names none: the planning term, or (while the backend leaves
// it null, a Backend B question) the newest term that has a run, else the newest term.
export function defaultTermId(terms) {
  if (!terms) return undefined;
  if (terms.planning_term_id) return terms.planning_term_id;
  const items = terms.items ?? [];
  return (items.find((term) => term.run_count > 0) ?? items[0])?.id;
}

export function useForecastContext() {
  const [params, setParams] = useSearchParams();
  const terms = useForecastTerms(true);
  const termId = Number(params.get("termId")) || defaultTermId(terms.data);
  const requestedRun = params.get("runId");
  const runs = useForecastRuns(termId, true);
  const run =
    runs.data?.find((row) => (row.id ?? row.forecast_run_id) === requestedRun) ??
    (!requestedRun ? runs.data?.find((row) => row.status === "completed") : undefined);
  // Older links contain just a run ID. Resolve them using term-scoped contract reads.
  const lookup = useQuery({
    queryKey: ["coordinator", "run-lookup", requestedRun, termId],
    enabled: Boolean(requestedRun && !run && runs.isSuccess && terms.isSuccess),
    queryFn: async () => {
      for (const term of terms.data.items) {
        if (term.id === termId || term.run_count === 0) continue;
        const rows = await allPages((page) => listForecastRuns({ termId: term.id, ...page }));
        const match = rows.find((row) => (row.id ?? row.forecast_run_id) === requestedRun);
        if (match) return match;
      }
      return null;
    },
  });
  const resolved = run ?? lookup.data;
  return {
    terms,
    runs,
    lookup,
    termId: resolved?.academic_term_id ?? termId,
    run: resolved,
    runId: resolved?.id ?? resolved?.forecast_run_id,
    requestedRun,
    courseId: params.get("courseId"),
    pending: terms.isPending || runs.isLoading || (lookup.isFetching && !resolved),
    error: terms.error ?? runs.error ?? lookup.error,
    retry: () => {
      if (terms.isError) terms.refetch();
      if (runs.isError) runs.refetch();
      if (lookup.isError) lookup.refetch();
    },
    setContext: (next) => setParams(next),
  };
}

/** The four comparison cells of a course row: last year's same term, its registrations, the change and the change in %.
 *  Empty when the data has no registrations for that term. */
export const previousYearCells = (row) => {
  const term = row.previous_year_term
    ? row.previous_year_term.replace(/^./, (c) => c.toUpperCase())
    : "";
  return [
    term,
    row.previous_year_registered ?? "",
    row.change_vs_previous_year ?? "",
    row.change_vs_previous_year_pct ?? "",
  ];
};

/** A seat number for a CSV cell: whole seats (2026-12-21); empty stays empty. */
export const roundSeats = (value) =>
  value == null || value === "" || Number.isNaN(Number(value)) ? value : Math.round(Number(value));

export function downloadForecastCsv(name, rows) {
  const csv = rows
    .map((row) =>
      row
        .map((cell) => {
          const value = String(cell ?? "");
          const safe =
            typeof cell === "string" && /^[\s]*[=+\-@]|^[\t\r\n]/.test(value) ? `'${value}` : value;
          return `"${safe.replaceAll('"', '""')}"`;
        })
        .join(","),
    )
    .join("\r\n");
  saveCsvText(name, csv);
}

// Saves CSV text as a file. The byte order mark lets Excel read Arabic text.
export function saveCsvText(name, csv) {
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function bylawTotals(rows) {
  const totals = new Map();
  for (const row of rows) {
    if (row.predicted_headcount == null) continue;
    const bylaw = row.bylaw_code ?? "unknown";
    totals.set(bylaw, (totals.get(bylaw) ?? 0) + Math.round(Number(row.predicted_headcount) * 100));
  }
  return [...totals].map(([bylaw, cents]) => ({ bylaw, headcount: cents / 100 }));
}

export const BYLAW_CODES = ["old_cs", "bylaw_2025"];

// The usual information cutoff for a run: the newest finalised term (results, no blank
// grades) among `cutoffs` (newest first), else the newest term before the target.
export function defaultCutoffId(cutoffs) {
  return (cutoffs.find((term) => term.is_finalised) ?? cutoffs[0])?.id;
}
