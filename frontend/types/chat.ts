// Mirrors backend/app/modules/chat/schemas + service views. Keep in sync with contracts/api.
export type ProRole = "lawyer" | "psychologist" | "counselor" | "therapist";
// `survivor` remains for the existing auth/chat contract; new RBAC may use `user`.
export type Role = "admin" | "user" | "guest" | "survivor" | ProRole;

export interface Me {
  id: string;
  email?: string | null;
  display_name?: string | null;
  role: Role;
  alias: string;
  verified: boolean;
  is_demo: boolean;
  locked?: boolean;
}

export interface Professional {
  id: string;
  alias: string;
  role: ProRole;
  languages: string;
  is_demo: boolean;
  verified: boolean;
}

export type ConversationStatus = "pending" | "active" | "ended" | "blocked" | "declined";

export interface Conversation {
  id: string;
  consultation_id?: string | null;
  my_role: "survivor" | "professional";
  counterpart: { alias: string; role: Role | "unknown"; verified: boolean; is_demo: boolean };
  status: ConversationStatus;
  unread_count: number;
  disappearing_seconds: number | null;
  created_at: string;
  last_activity_at: string;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  from_me: boolean;
  body: string;
  created_at: string;
  expires_at: string | null;
  read: boolean;
  /** client-only: optimistic send state */
  local?: "sending" | "failed";
}

export type ServerEvent =
  | { type: "message"; message: ChatMessage }
  | { type: "conversation"; conversation_id: string }
  | { type: "conversation_removed"; conversation_id: string }
  | { type: "read"; conversation_id: string; up_to_message_id: string }
  | { type: "typing"; conversation_id: string }
  | { type: "pong" };
