"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { authClient, authMessage } from "~/lib/auth-client";
import { MIN_PASSWORD_LENGTH } from "~/lib/types";
import { FormField } from "./form-field";

export function AuthCard() {
  return (
    <Card>
      <CardContent>
        <Tabs defaultValue="sign-in" className="gap-6">
          <TabsList className="w-full group-data-horizontal/tabs:h-11">
            <TabsTrigger value="sign-in">Anmelden</TabsTrigger>
            <TabsTrigger value="sign-up">Konto erstellen</TabsTrigger>
          </TabsList>
          <TabsContent value="sign-in">
            <AuthForm mode="sign-in" />
          </TabsContent>
          <TabsContent value="sign-up">
            <AuthForm mode="sign-up" />
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const isNew = mode === "sign-up";

  const submit = (data: FormData) =>
    startTransition(async () => {
      setError(undefined);
      const text = (name: string) => data.get(name) as string;
      const email = text("email").trim();
      const password = text("password");
      const result = isNew
        ? await authClient.signUp.email({
            name: text("name").trim(),
            email,
            password,
          })
        : await authClient.signIn.email({ email, password });
      if (result.error) setError(authMessage(result.error));
      else router.refresh();
    });

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit(new FormData(event.currentTarget));
      }}
    >
      {isNew && (
        <FormField
          label="Name"
          name="name"
          autoComplete="name"
          maxLength={60}
          pattern=".*\S.*"
        />
      )}
      <FormField
        label="E-Mail"
        name="email"
        type="email"
        autoComplete="email"
      />
      <FormField
        label="Passwort"
        name="password"
        type="password"
        autoComplete={isNew ? "new-password" : "current-password"}
        minLength={isNew ? MIN_PASSWORD_LENGTH : undefined}
        maxLength={128}
        hint={isNew ? `Mindestens ${MIN_PASSWORD_LENGTH} Zeichen` : undefined}
      />
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      <Button type="submit" className="h-11" disabled={pending}>
        {isNew ? "Konto erstellen" : "Anmelden"}
      </Button>
    </form>
  );
}
