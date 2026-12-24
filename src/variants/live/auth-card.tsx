"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import { authClient, authMessage } from "~/lib/auth-client";

/** Sign-in and sign-up both happen on Zitadel's pages. */
export function AuthCard() {
  // Set when Zitadel sends somebody back who may not come in
  const returned = useSearchParams().get("error");
  const [error, setError] = useState(
    returned ? authMessage({ code: returned }) : undefined,
  );
  const [pending, setPending] = useState(false);

  const start = async (isNew: boolean) => {
    setPending(true);
    setError(undefined);
    const result = await authClient.signIn
      .social({
        provider: "zitadel",
        callbackURL: "/",
        errorCallbackURL: "/",
        additionalParams: isNew ? { prompt: "create" } : undefined,
      })
      .catch(() => ({ error: {} }));
    if (result.error) {
      setError(authMessage(result.error));
      setPending(false);
    }
  };

  return (
    <Card>
      <CardContent className="grid gap-3">
        {error && (
          <p role="alert" className="text-destructive mb-1 text-sm">
            {error}
          </p>
        )}
        <Button
          className="h-11"
          disabled={pending}
          onClick={() => void start(false)}
        >
          Anmelden
        </Button>
        <Button
          variant="outline"
          className="h-11"
          disabled={pending}
          onClick={() => void start(true)}
        >
          Konto erstellen
        </Button>
        <p className="text-muted-foreground mt-1 text-sm">
          Du wirst zur sicheren Anmeldung bei Zitadel weitergeleitet.
        </p>
      </CardContent>
    </Card>
  );
}
