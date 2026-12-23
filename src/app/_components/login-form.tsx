"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";

export function LoginForm() {
  const router = useRouter();
  const login = useMutation({
    mutationFn: async (password: string) => {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (response.status === 401)
        throw new Error("Das Passwort stimmt nicht.");
      if (response.status === 429) {
        throw new Error("Zu viele Versuche. Warte kurz und probier es erneut.");
      }
      if (!response.ok) throw new Error("Das hat nicht geklappt.");
    },
    onSuccess: () => router.refresh(),
  });

  return (
    <form
      className="grid gap-4"
      onSubmit={(submit) => {
        submit.preventDefault();
        const data = new FormData(submit.currentTarget);
        login.mutate(data.get("password") as string);
      }}
    >
      <div className="grid gap-2">
        <Label htmlFor="password">Passwort</Label>
        <Input
          id="password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          aria-invalid={login.isError}
          aria-describedby="password-error"
          className="h-11 text-base sm:text-sm"
        />
        <p
          id="password-error"
          role="alert"
          className="text-destructive text-sm"
        >
          {login.error?.message}
        </p>
      </div>
      <Button type="submit" className="h-11" disabled={login.isPending}>
        Anmelden
      </Button>
    </form>
  );
}
