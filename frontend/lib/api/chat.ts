import type { ChatMessage, Conversation, Me, Professional } from "@/types/chat";
import { api } from "./client";

export interface TranslationResult { translation: string; target: "en" | "am" | "om" | "ti"; ai_generated: boolean }

export const authApi = {
  me: () => api<Me>("GET", "/auth/me"),
  personas: () => api<Me[]>("GET", "/auth/demo/personas"),
  login: (persona_id: string) => api<Me>("POST", "/auth/demo/login", { persona_id }),
  passwordLogin: (email: string, password: string) => api<Me>("POST", "/auth/login", { email, password }),
  register: (email: string, password: string, display_name?: string) => api<Me>("POST", "/auth/register", { email, password, display_name }),
  logout: () => api<{ signed_out: boolean }>("POST", "/auth/logout"),
};

export const chatApi = {
  professionals: () => api<Professional[]>("GET", "/chat/available-professionals"),
  conversations: () => api<Conversation[]>("GET", "/chat/conversations"),
  start: (professional_id: string, consent: boolean, consultation_id?: string) =>
    api<Conversation>("POST", "/chat/conversations", { professional_id, consent, consultation_id }),
  respond: (id: string, action: "accept" | "decline") =>
    api<Conversation>("POST", `/chat/conversations/${id}/respond`, { action }),
  end: (id: string) => api<Conversation>("POST", `/chat/conversations/${id}/end`),
  block: (id: string) => api<Conversation>("POST", `/chat/conversations/${id}/block`),
  remove: (id: string) => api<{ deleted: boolean }>("DELETE", `/chat/conversations/${id}`),
  setTimer: (id: string, disappearing_seconds: number | null) =>
    api<Conversation>("PATCH", `/chat/conversations/${id}/settings`, { disappearing_seconds }),
  messages: (id: string, before?: string) =>
    api<{ messages: ChatMessage[]; has_more: boolean }>(
      "GET",
      `/chat/conversations/${id}/messages?limit=50${before ? `&before=${encodeURIComponent(before)}` : ""}`,
    ),
  send: (id: string, body: string, client_msg_id: string) =>
    api<ChatMessage>("POST", `/chat/conversations/${id}/messages`, { body, client_msg_id }),
  translationStatus: () => api<{ available: boolean; consented: boolean }>("GET", "/chat/translation"),
  translationConsent: () => api<{ consented: boolean }>("POST", "/chat/translation/consent"),
  translationWithdraw: () => api<{ consented: boolean }>("DELETE", "/chat/translation/consent"),
  translationAutomaticStatus: () => api<{ enabled: boolean; target_language: string | null }>("GET", "/chat/translation/automatic"),
  translationAutomaticSet: (body: { enabled: boolean; target_language: string }) =>
    api<{ enabled: boolean; target_language: string }>("POST", "/chat/translation/automatic", body),
  translateDraft: (text: string, target: "en" | "am" | "om" | "ti") =>
    api<TranslationResult>("POST", "/chat/translate", { text, target }),
  translateMessage: (convId: string, messageId: string, target: "en" | "am" | "om" | "ti") =>
    api<TranslationResult>("POST", `/chat/conversations/${convId}/messages/${messageId}/translate`, { target }),
  markRead: (id: string, up_to_message_id: string) =>
    api<{ marked: number }>("POST", `/chat/conversations/${id}/read`, { up_to_message_id }),
};
