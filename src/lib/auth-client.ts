import { adminClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({ plugins: [adminClient()] });

const MESSAGES: Record<string, string> = {
  BANNED_USER: "Dieses Konto ist gesperrt.",
  email_not_verified:
    "Bestätige zuerst deine E-Mail-Adresse. Den Code dafür hast du per Mail bekommen.",
  account_not_linked: "Mit dieser E-Mail gibt es schon ein anderes Konto.",
  access_denied: "Die Anmeldung wurde abgebrochen.",
};

export function authMessage(error: { code?: string; status?: number }) {
  if (error.status === 429) {
    return "Zu viele Versuche. Warte kurz und probier es erneut.";
  }
  return MESSAGES[error.code ?? ""] ?? "Das hat nicht geklappt.";
}
