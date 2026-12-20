import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Badge, Button, Card, CardBody, CardHeader, EmptyState, Field, Skeleton, Textarea } from "@/components/ui";
import { useToast } from "@/hooks/useToast";
import { formatNumber } from "@/utils/format";

const MAX = 10;

function Pick({ legend, items, picked, onToggle, empty }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-label-lg font-medium text-on-surface">{legend}</legend>
      {items.length === 0 ? (
        <p className="text-body-sm text-on-surface-variant">{empty}</p>
      ) : (
        <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto">
          {items.map((c) => (
            <li key={c.course_id}>
              <label className="flex cursor-pointer items-start gap-2 rounded-md p-2 hover:bg-surface-container-low">
                <input
                  type="checkbox"
                  className="mt-1 size-4 accent-primary"
                  checked={picked.has(c.course_id)}
                  onChange={() => onToggle(c.course_id)}
                />
                <span className="min-w-0 text-body-md">
                  <bdi className="font-medium">{c.code ?? c.course_code}</bdi>{" "}
                  <span className="text-on-surface-variant">{c.title}</span>
                  <span className="ms-2 text-label-md text-on-surface-variant">
                    {formatNumber(c.credits)}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}

/**
 * Checks an add/drop against the credit limit. The check saves nothing.
 * `check(body)` calls the API; `queryKey` identifies the student. The check itself lists what is
 * registered (to drop) and what can be added. With `request` ({ send, queryKey }) an allowed change
 * can be sent to the advisor, who approves or rejects it (student only).
 */
export function AddDropChecker({ check, queryKey, request }) {
  const { t } = useTranslation("advising");
  const toast = useToast();
  const client = useQueryClient();
  const [note, setNote] = useState("");
  const send = useMutation({
    mutationFn: (body) => request.send(body),
    onSuccess: () => {
      toast.success(t("requests.sent"));
      client.invalidateQueries({ queryKey: request.queryKey });
      setAdd(new Set());
      setDrop(new Set());
      setNote("");
      mutation.reset();
    },
    onError: (e) => toast.error(e.message),
  });
  const [add, setAdd] = useState(new Set());
  const [drop, setDrop] = useState(new Set());
  const [error, setError] = useState(null);
  const mutation = useMutation({ mutationFn: (body) => check(body), onError: setError, onMutate: () => setError(null) });
  const run = (nextAdd, nextDrop) =>
    mutation.mutate({ add: [...nextAdd], drop: [...nextDrop] });
  // The "no change" check also tells which courses are registered now.
  const base = useQuery({ queryKey, queryFn: () => check({ add: [], drop: [] }) });
  const result = mutation.data ?? base.data;
  const toggle = (set, setSet, id) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else if (next.size < MAX) next.add(id);
    setSet(next);
  };

  if (base.isPending) return <Skeleton className="h-64 w-full" />;
  if (base.isError)
    return <Alert tone="danger" title={t("addDrop.failed")}>{base.error?.message}</Alert>;
  if (base.data === null)
    return <EmptyState icon="event_busy" title={t("addDrop.noTermTitle")} description={t("addDrop.noTermBody")} />;

  const limit = result?.credit_limit;
  const verdict =
    result?.allowed === true ? "allowed" : result?.allowed === false ? "blocked" : "unknown";
  const tone = { allowed: "success", blocked: "danger", unknown: "warning" }[verdict];

  return (
    <div className="flex flex-col gap-5">
      <Alert tone="policy">{request ? t("addDrop.requestInfo") : t("addDrop.readOnly")}</Alert>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader title={t("addDrop.dropTitle")} />
          <CardBody>
            <Pick
              legend={t("addDrop.dropLegend")}
              items={base.data?.registered ?? []}
              picked={drop}
              onToggle={(id) => toggle(drop, setDrop, id)}
              empty={t("addDrop.noRegistered")}
            />
          </CardBody>
        </Card>
        <Card className="min-w-0">
          <CardHeader title={t("addDrop.addTitle")} />
          <CardBody>
            <Pick
              legend={t("addDrop.addLegend")}
              items={base.data?.addable ?? []}
              picked={add}
              onToggle={(id) => toggle(add, setAdd, id)}
              empty={t("addDrop.noCandidates")}
            />
          </CardBody>
        </Card>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button icon="rule" loading={mutation.isPending} onClick={() => run(add, drop)}>
          {t("addDrop.check")}
        </Button>
        <span className="text-body-sm text-on-surface-variant">
          {t("addDrop.selected", { add: add.size, drop: drop.size })}
        </span>
      </div>
      {error && <Alert tone="danger" title={t("addDrop.failed")}>{error.message}</Alert>}
      {mutation.data && (
        <Card className="min-w-0" aria-live="polite">
          <CardHeader title={t("addDrop.resultTitle")} />
          <CardBody className="flex flex-col gap-4">
            <Alert tone={tone} title={t(`addDrop.verdict.${verdict}`)} />
            <dl className="grid gap-3 sm:grid-cols-3">
              <div>
                <dt className="text-label-md text-on-surface-variant">{t("addDrop.before")}</dt>
                <dd className="text-headline-sm">{formatNumber(result.registered_credits)}</dd>
              </div>
              <div>
                <dt className="text-label-md text-on-surface-variant">{t("addDrop.after")}</dt>
                <dd className="text-headline-sm">{formatNumber(result.credits_after)}</dd>
              </div>
              <div>
                <dt className="text-label-md text-on-surface-variant">{t("addDrop.limit")}</dt>
                <dd className="text-headline-sm">
                  {limit?.max_credits == null ? "—" : formatNumber(limit.max_credits)}
                </dd>
              </div>
            </dl>
            {result.problems.length > 0 && (
              <ul className="flex flex-col gap-2">
                {result.problems.map((p, i) => (
                  <li key={`${p.code}-${p.course_id ?? i}`} className="flex flex-wrap items-center gap-2">
                    <Badge tone="danger">{t(`addDrop.problem.${p.code}`, { defaultValue: p.code })}</Badge>
                    {p.course_code && <bdi className="font-medium">{p.course_code}</bdi>}
                    {p.code === "EXCEEDS_CREDIT_LIMIT" || p.code === "BELOW_MINIMUM_LOAD" ? (
                      <span className="text-body-sm text-on-surface-variant">
                        {t("addDrop.problemNumbers", {
                          credits: formatNumber(result.credits_after),
                          limit: formatNumber(p.max_credits ?? p.min_credits),
                        })}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            {request && result.allowed !== false && (add.size > 0 || drop.size > 0) && (
              <div className="flex flex-col gap-3 border-t border-outline-variant/70 pt-4">
                <Field label={t("requests.noteLabel")}>
                  {(field) => <Textarea {...field} rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />}
                </Field>
                <div>
                  <Button
                    icon="send"
                    loading={send.isPending}
                    onClick={() => send.mutate({ add: [...add], drop: [...drop], ...(note.trim() ? { note: note.trim() } : {}) })}
                  >
                    {t("requests.send")}
                  </Button>
                </div>
              </div>
            )}
            {result.warnings.length > 0 && (
              <ul className="flex flex-col gap-1 text-body-sm text-on-surface-variant">
                {result.warnings.map((w, i) => (
                  <li key={`${w.code}-${i}`}>{t(`addDrop.warning.${w.code}`, { defaultValue: w.code })}</li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      )}
    </div>
  );
}
