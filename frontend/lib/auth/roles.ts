import type { Role } from "@/types/chat";

/** Landing route for a signed-in account. Registration always creates survivors;
 * professionals arrive here after sign-in or after admin approval. */
export function roleHome(role: Role | string | undefined): string {
  switch (role) {
    case "admin": return "/admin";
    case "lawyer": return "/lawyer/dashboard";
    case "psychologist": return "/psychologist/dashboard";
    case "counselor": return "/counsellor/dashboard";
    // Therapists are verified chat professionals only: no dashboard or consultation category exists for them.
    case "therapist": return "/support/chat";
    default: return "/home";
  }
}
