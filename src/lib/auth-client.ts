import { adminClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({ plugins: [adminClient()] });

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "E-Mail oder Passwort stimmt nicht.",
  INVALID_PASSWORD: "Das aktuelle Passwort stimmt nicht.",
  INVALID_EMAIL: "Das ist keine gültige E-Mail-Adresse.",
  USER_ALREADY_EXISTS: "Mit dieser E-Mail gibt es schon ein Konto.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
    "Mit dieser E-Mail gibt es schon ein Konto.",
  PASSWORD_TOO_SHORT: "Das Passwort ist zu kurz.",
  PASSWORD_TOO_LONG: "Das Passwort ist zu lang.",
  BANNED_USER: "Dieses Konto ist gesperrt.",
};

export function authMessage(error: { code?: string; status: number }) {
  if (error.status === 429) {
    return "Zu viele Versuche. Warte kurz und probier es erneut.";
  }
  return MESSAGES[error.code ?? ""] ?? "Das hat nicht geklappt.";
}
