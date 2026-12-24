import { headers } from "next/headers";

import { type CurrentUser, getCurrentUser, isConfigured } from "~/variant/auth";
import { AuthCard } from "~/variant/auth-card";
import { SearchProvider } from "./search";

/** Shows its children to signed-in users and the sign-in form to others. */
export async function Gate({
  children,
}: {
  children: (user: CurrentUser) => React.ReactNode;
}) {
  const user = await getCurrentUser(await headers());
  if (user) return <SearchProvider>{children(user)}</SearchProvider>;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-8 px-4 py-12">
      <div>
        <h1 className="font-heading text-5xl font-extrabold tracking-tight">
          FunForge
        </h1>
        <p className="text-muted-foreground mt-3 text-lg">
          {isConfigured()
            ? "Events mit Freunden und alle Bilder dazu."
            : "Die Seite wird gerade eingerichtet."}
        </p>
      </div>
      {isConfigured() && <AuthCard />}
    </main>
  );
}
