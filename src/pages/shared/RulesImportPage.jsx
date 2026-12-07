import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Button,
  Card,
  CardBody,
  CardHeader,
  ConfirmDialog,
  PageHeader,
} from "@/components/ui";
import { useToast } from "@/hooks/useToast";
import { rulesImportApi } from "@/services/api/shared/advising";
import { formatNumber } from "@/utils/format";

const MAX_CHARS = 14000;

function download(text, name) {
  // A leading BOM makes Excel read the file as UTF-8.
  const url = URL.createObjectURL(new Blob(["﻿", text], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

function ChangeList({ title, items, render }) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className="text-label-lg font-medium text-on-surface">
        {title} · {formatNumber(items.length)}
      </h3>
      <ul className="mt-1 flex flex-col gap-0.5 text-body-md text-on-surface-variant">
        {items.map((x) => (
          <li key={`${x.bylaw}-${x.priority}`}>
            <bdi>{render(x)}</bdi>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Credit-limit rules by CSV: download the template, edit it, validate, then apply. */
export default function RulesImportPage() {
  const { t } = useTranslation("advising");
  const toast = useToast();
  const client = useQueryClient();
  const input = useRef(null);
  const [file, setFile] = useState(null); // { name, text }
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [confirm, setConfirm] = useState(false);

  const template = useMutation({
    mutationFn: rulesImportApi.template,
    onSuccess: (text) => download(text, "credit-limit-rules.csv"),
    onError: (e) => toast.error(e.message),
  });
  const run = useMutation({
    mutationFn: ({ apply }) => rulesImportApi.run(file.text, apply),
    onMutate: () => setError(null),
    onSuccess: (data) => {
      setResult(data);
      setConfirm(false);
      if (data.applied) {
        toast.success(t("rulesImport.applied"));
        client.invalidateQueries();
      }
    },
    onError: (e) => {
      setResult(null);
      setConfirm(false);
      setError(e);
    },
  });

  const pick = async (event) => {
    const chosen = event.target.files?.[0];
    setResult(null);
    setError(null);
    if (!chosen) return setFile(null);
    const text = await chosen.text();
    if (text.length > MAX_CHARS) {
      setFile(null);
      return setError({ message: t("rulesImport.tooLarge", { max: formatNumber(MAX_CHARS) }) });
    }
    setFile({ name: chosen.name, text });
  };

  const issues = error?.details?.issues ?? [];
  const changes = result ? result.created.length + result.updated.length + result.deleted.length : 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={[t("rulesImport.eyebrow")]}
        title={t("rulesImport.title")}
        description={t("rulesImport.description")}
      />
      <Alert tone="policy">{t("rulesImport.scope")}</Alert>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader title={t("rulesImport.step1")} />
          <CardBody className="flex flex-col items-start gap-3">
            <p className="text-body-md text-on-surface-variant">{t("rulesImport.step1Body")}</p>
            <Button variant="secondary" icon="download" loading={template.isPending} onClick={() => template.mutate()}>
              {t("rulesImport.download")}
            </Button>
          </CardBody>
        </Card>
        <Card className="min-w-0">
          <CardHeader title={t("rulesImport.step2")} />
          <CardBody className="flex flex-col items-start gap-3">
            <input
              ref={input}
              type="file"
              accept=".csv,text/csv,text/plain"
              onChange={pick}
              className="sr-only"
              aria-label={t("rulesImport.choose")}
            />
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="secondary" icon="upload_file" onClick={() => input.current?.click()}>
                {t("rulesImport.choose")}
              </Button>
              <bdi className="text-body-md text-on-surface-variant">{file?.name ?? t("rulesImport.noFile")}</bdi>
            </div>
            <Button icon="rule" disabled={!file} loading={run.isPending && !confirm} onClick={() => run.mutate({ apply: false })}>
              {t("rulesImport.validate")}
            </Button>
          </CardBody>
        </Card>
      </div>

      {error && (
        <Alert tone="danger" title={t("rulesImport.rejected")}>
          {issues.length === 0 ? (
            error.message
          ) : (
            <ul className="mt-1 list-disc ps-5">
              {issues.slice(0, 30).map((i, n) => (
                <li key={n}>
                  <bdi className="font-medium">{i.path}</bdi> {i.message}
                </li>
              ))}
              {issues.length > 30 && <li>{t("rulesImport.more", { count: issues.length - 30 })}</li>}
            </ul>
          )}
        </Alert>
      )}

      {result && (
        <Card aria-live="polite">
          <CardHeader
            title={result.applied ? t("rulesImport.resultApplied") : t("rulesImport.resultChecked")}
            subtitle={t("rulesImport.counts", {
              rows: formatNumber(result.rows),
              unchanged: formatNumber(result.unchanged),
            })}
          />
          <CardBody className="flex flex-col gap-4">
            {changes === 0 ? (
              <p className="text-body-md text-on-surface-variant">{t("rulesImport.noChanges")}</p>
            ) : (
              <>
                <ChangeList title={t("rulesImport.created")} items={result.created} render={(x) => `${x.bylaw} · ${x.priority}`} />
                <ChangeList
                  title={t("rulesImport.updated")}
                  items={result.updated}
                  render={(x) => `${x.bylaw} · ${x.priority} — ${x.fields.join(", ")}`}
                />
                <ChangeList title={t("rulesImport.deleted")} items={result.deleted} render={(x) => `${x.bylaw} · ${x.priority}`} />
              </>
            )}
            {!result.applied && changes > 0 && (
              <div>
                <Button icon="check" onClick={() => setConfirm(true)}>
                  {t("rulesImport.apply")}
                </Button>
              </div>
            )}
          </CardBody>
        </Card>
      )}

      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={() => run.mutate({ apply: true })}
        loading={run.isPending}
        title={t("rulesImport.confirmTitle")}
        description={t("rulesImport.confirmBody")}
        confirmLabel={t("rulesImport.apply")}
      />
    </div>
  );
}
