import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Select,
  Skeleton,
  Textarea,
} from "@/components/ui";
import { chatKeys, useConversations } from "@/features/messages/useMessages";
import { chatApi } from "@/services/api/shared/advising";
import { cn } from "@/utils/cn";
import { formatNumber, formatRelativeTime } from "@/utils/format";

function Thread({ withId, name, role }) {
  const { t } = useTranslation("advising");
  const client = useQueryClient();
  const [text, setText] = useState("");
  const [sendError, setSendError] = useState(null);
  const end = useRef(null);
  const thread = useQuery({
    queryKey: chatKeys.thread(withId),
    queryFn: () => chatApi.messages(withId, { limit: 100 }),
  });
  const unread = (thread.data?.items ?? []).filter((m) => !m.mine && !m.read_at).length;
  const markRead = useMutation({
    mutationFn: () => chatApi.markRead(withId),
    onSuccess: () => client.invalidateQueries({ queryKey: chatKeys.conversations }),
  });
  useEffect(() => {
    if (unread > 0 && !markRead.isPending) markRead.mutate();
    // Mark again only when new unread messages arrive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unread]);
  useEffect(() => {
    end.current?.scrollIntoView?.({ block: "end" });
  }, [thread.data?.items?.length]);

  const send = useMutation({
    mutationFn: () => chatApi.send(withId, text.trim()),
    onMutate: () => setSendError(null),
    onSuccess: () => {
      setText("");
      client.invalidateQueries({ queryKey: chatKeys.all });
    },
    onError: setSendError,
  });
  const submit = (event) => {
    event.preventDefault();
    if (text.trim() && !send.isPending) send.mutate();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-3 border-b border-outline-variant/70 px-4 py-3">
        <Avatar name={name} size="sm" />
        <div className="min-w-0">
          <p className="truncate font-medium text-on-surface">{name}</p>
          <p className="text-label-md text-on-surface-variant">{t(`messages.roles.${role}`, { defaultValue: role })}</p>
        </div>
      </header>
      <div className="flex min-h-64 flex-1 flex-col gap-2 overflow-y-auto p-4" aria-live="polite">
        {thread.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : thread.isError ? (
          <ErrorState error={thread.error} onRetry={thread.refetch} />
        ) : thread.data.items.length === 0 ? (
          <p className="m-auto text-body-md text-on-surface-variant">{t("messages.emptyThread")}</p>
        ) : (
          thread.data.items.map((m) => (
            <div key={m.id} className={cn("flex", m.mine ? "justify-end" : "justify-start")}>
              <div
                className={cn(
                  "max-w-[85%] rounded-lg px-3 py-2 text-body-md",
                  m.mine ? "bg-primary text-on-primary" : "bg-surface-container-high text-on-surface",
                )}
              >
                <p className="whitespace-pre-wrap break-words">{m.body}</p>
                <p className={cn("mt-0.5 text-label-sm", m.mine ? "text-on-primary/70" : "text-on-surface-variant")}>
                  {formatRelativeTime(m.created_at)}
                </p>
              </div>
            </div>
          ))
        )}
        <div ref={end} />
      </div>
      {sendError && (
        <Alert tone="danger" className="mx-4 mb-2">
          {sendError.code === "CHAT_NOT_ALLOWED" ? t("messages.notAllowed") : sendError.message}
        </Alert>
      )}
      <form onSubmit={submit} className="flex items-end gap-2 border-t border-outline-variant/70 p-3">
        <Textarea
          rows={2}
          value={text}
          maxLength={2000}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) submit(e);
          }}
          placeholder={t("messages.placeholder")}
          aria-label={t("messages.placeholder")}
          className="min-h-10 flex-1 resize-none"
        />
        <Button type="submit" icon="send" disabled={!text.trim()} loading={send.isPending}>
          {t("messages.send")}
        </Button>
      </form>
    </div>
  );
}

export default function MessagesPage() {
  const { t } = useTranslation("advising");
  const [params, setParams] = useSearchParams();
  const withId = Number(params.get("with")) || null;
  const conversations = useConversations();
  const contacts = useQuery({ queryKey: ["chat", "contacts"], queryFn: chatApi.contacts });
  const open = (id) => setParams(id ? { with: String(id) } : {});

  const items = conversations.data?.items ?? [];
  const known = new Map([
    ...(contacts.data?.items ?? []).map((c) => [c.id, c]),
    ...items.map((c) => [c.user.id, c.user]),
  ]);
  const current = withId ? known.get(withId) : null;
  const fresh = (contacts.data?.items ?? []).filter((c) => !items.some((i) => i.user.id === c.id));

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-serif text-headline-lg font-medium text-on-surface">{t("messages.title")}</h1>
      <Card className="flex min-h-[32rem] overflow-hidden">
        <aside className={cn("flex w-full flex-col border-e border-outline-variant/70 md:w-80 md:shrink-0", withId && "hidden md:flex")}>
          <div className="border-b border-outline-variant/70 p-3">
            <Select
              aria-label={t("messages.newMessage")}
              value=""
              options={[
                { value: "", label: t("messages.newMessage") },
                ...fresh.map((c) => ({
                  value: c.id,
                  label: `${c.name} · ${t(`messages.roles.${c.role}`, { defaultValue: c.role })}`,
                })),
              ]}
              onChange={(e) => e.target.value && open(Number(e.target.value))}
            >
            </Select>
          </div>
          <ul className="flex-1 overflow-y-auto">
            {conversations.isLoading ? (
              <li className="p-3"><Skeleton className="h-12 w-full" /></li>
            ) : conversations.isError ? (
              <li className="p-3"><ErrorState error={conversations.error} onRetry={conversations.refetch} /></li>
            ) : items.length === 0 ? (
              <li className="p-6 text-body-md text-on-surface-variant">{t("messages.none")}</li>
            ) : (
              items.map((c) => (
                <li key={c.user.id}>
                  <button
                    type="button"
                    onClick={() => open(c.user.id)}
                    aria-current={withId === c.user.id ? "true" : undefined}
                    className={cn(
                      "flex w-full items-center gap-3 px-4 py-3 text-start hover:bg-surface-container-low",
                      withId === c.user.id && "bg-surface-container",
                    )}
                  >
                    <Avatar name={c.user.name} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate font-medium text-on-surface">{c.user.name}</span>
                        <span className="shrink-0 text-label-sm text-on-surface-variant">
                          {formatRelativeTime(c.last_message.created_at)}
                        </span>
                      </span>
                      <span className="block truncate text-body-sm text-on-surface-variant">
                        {c.last_message.mine ? `${t("messages.you")}: ` : ""}
                        {c.last_message.body}
                      </span>
                    </span>
                    {c.unread_count > 0 && (
                      <Badge tone="primary" aria-label={t("messages.unread", { count: c.unread_count })}>
                        {formatNumber(c.unread_count)}
                      </Badge>
                    )}
                  </button>
                </li>
              ))
            )}
          </ul>
        </aside>
        <section className={cn("min-w-0 flex-1 flex-col", withId ? "flex" : "hidden md:flex")}>
          {withId && current ? (
            <>
              <div className="border-b border-outline-variant/70 p-2 md:hidden">
                <Button variant="ghost" size="sm" icon="arrow_back" onClick={() => open(null)}>
                  {t("messages.back")}
                </Button>
              </div>
              <Thread key={withId} withId={withId} name={current.name} role={current.role} />
            </>
          ) : (
            <EmptyState icon="forum" title={t("messages.pickTitle")} description={t("messages.pickBody")} className="m-auto" />
          )}
        </section>
      </Card>
    </div>
  );
}
