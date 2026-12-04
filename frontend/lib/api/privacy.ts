import { api } from "./client";

export interface PrivacySettings { pin_set: boolean; idle_lock_minutes: number | null; locked_out_seconds: number }

export const privacyApi = {
  settings: () => api<PrivacySettings>("GET", "/privacy/settings"),
  setPin: (pin: string, current_pin?: string) => api<PrivacySettings>("PUT", "/privacy/pin", { pin, ...(current_pin ? { current_pin } : {}) }),
  removePin: (pin: string) => api<PrivacySettings>("POST", "/privacy/pin/remove", { pin }),
  setIdle: (idle_lock_minutes: number | null) => api<PrivacySettings>("PATCH", "/privacy/settings", { idle_lock_minutes }),
  lock: (keepalive = false) => api<{ locked: boolean }>("POST", "/privacy/lock", undefined, { keepalive }),
  unlock: (pin: string) => api<{ locked: boolean }>("POST", "/privacy/unlock", { pin }),
};
