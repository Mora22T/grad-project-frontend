import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { env } from "@/config/env";
import { chatApi } from "@/services/api/shared/advising";

export const chatKeys = {
  all: ["chat"],
  conversations: ["chat", "conversations"],
  thread: (id) => ["chat", "thread", id],
};

export function useConversations() {
  return useQuery({ queryKey: chatKeys.conversations, queryFn: chatApi.conversations });
}

/**
 * Opens the server-sent event stream once for a signed-in shell and refreshes the chat
 * queries when a message or a read mark arrives. EventSource reconnects by itself; on
 * reconnect the queries are refetched so nothing sent in between is missed.
 */
export function useChatStream() {
  const client = useQueryClient();
  useEffect(() => {
    if (typeof EventSource === "undefined") return undefined;
    const source = new EventSource(`${env.apiUrl}/chat/stream`, { withCredentials: true });
    const refresh = () => client.invalidateQueries({ queryKey: chatKeys.all });
    source.addEventListener("message", refresh);
    source.addEventListener("read", refresh);
    source.addEventListener("open", refresh);
    return () => source.close();
  }, [client]);
}
