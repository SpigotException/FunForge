import { headers } from "next/headers";

import { isConfigured, isSignedIn } from "~/server/auth";
import { LoginForm } from "./login-form";

/** Asks for the site password first, if one is set. */
export async function Gate({ children }: { children: React.ReactNode }) {
  if (isSignedIn(await headers())) return children;

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-4 pb-24">
      <h1 className="font-heading text-5xl font-extrabold tracking-tight">
        FunForge
      </h1>
      {isConfigured() ? (
        <LoginForm />
      ) : (
        <p className="text-muted-foreground">
          Die Seite wird gerade eingerichtet. Es fehlen noch die Zugangsdaten
          für den Speicher.
        </p>
      )}
    </main>
  );
}
