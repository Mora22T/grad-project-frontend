import { http } from "@/services/http";

/** Chat between the allowed role pairs (backend /chat/*). */
export const chatApi = {
  contacts: () => http.get("/chat/contacts"),
  conversations: () => http.get("/chat/conversations"),
  messages: (withId, query) => http.get("/chat/messages", { query: { with: withId, ...query } }),
  send: (to, body) => http.post("/chat/messages", { to, body }),
  markRead: (withId) => http.post("/chat/read", { with: withId }),
};

/** Credit-limit rules by CSV (coordinator and admin). */
export const rulesImportApi = {
  /** GET /rules/credit-limits/template: the current rules as CSV text. */
  template: () => http.get("/rules/credit-limits/template"),
  /** POST /rules/credit-limits/import. apply=false only validates and lists the changes. */
  run: (csv, apply) => http.post("/rules/credit-limits/import", { csv, apply }),
};

/** Add/drop requests, advisor side (backend /advisor/add-drop/requests). */
export const addDropRequestsApi = {
  list: (status) => http.get("/advisor/add-drop/requests", { query: status ? { status } : undefined }),
  decide: (id, decision, note) =>
    http.post(`/advisor/add-drop/requests/${id}/decision`, { decision, ...(note ? { note } : {}) }),
};
