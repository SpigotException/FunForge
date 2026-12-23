"use client";

import { KeyRoundIcon, LogOutIcon, UsersIcon } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Avatar, AvatarFallback } from "~/components/ui/avatar";
import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { authClient, authMessage } from "~/lib/auth-client";
import { initials } from "~/lib/format";
import { MIN_PASSWORD_LENGTH } from "~/lib/types";
import { type CurrentUser } from "~/server/auth";
import { FormField } from "./form-field";

export function UserMenu({ user }: { user: CurrentUser }) {
  const [changingPassword, setChangingPassword] = useState(false);

  const signOut = async () => {
    const { error } = await authClient.signOut();
    if (error) toast.error("Abmelden hat nicht geklappt.");
    // A full load also clears everything the page has cached
    else window.location.assign("/");
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="size-11 rounded-full p-0"
            aria-label="Dein Konto"
          >
            <Avatar className="size-9">
              <AvatarFallback className="text-foreground font-medium">
                {initials(user.name)}
              </AvatarFallback>
            </Avatar>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel className="py-2">
            <span className="text-foreground block truncate text-sm font-medium">
              {user.name}
            </span>
            <span className="block truncate font-normal">{user.email}</span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {user.isAdmin && (
            <DropdownMenuItem asChild className="h-10">
              <Link href="/admin">
                <UsersIcon /> Nutzerverwaltung
              </Link>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            className="h-10"
            onSelect={() => setChangingPassword(true)}
          >
            <KeyRoundIcon /> Passwort ändern
          </DropdownMenuItem>
          <DropdownMenuItem className="h-10" onSelect={() => void signOut()}>
            <LogOutIcon /> Abmelden
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={changingPassword} onOpenChange={setChangingPassword}>
        <DialogContent className="p-5 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">
              Passwort ändern
            </DialogTitle>
            <DialogDescription>
              Auf deinen anderen Geräten wirst du dabei abgemeldet.
            </DialogDescription>
          </DialogHeader>
          <PasswordForm onDone={() => setChangingPassword(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}

function PasswordForm({ onDone }: { onDone: () => void }) {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(async () => {
          const result = await authClient.changePassword({
            currentPassword: data.get("current") as string,
            newPassword: data.get("new") as string,
            revokeOtherSessions: true,
          });
          if (result.error) {
            setError(authMessage(result.error));
            return;
          }
          toast.success("Dein Passwort ist geändert.");
          onDone();
        });
      }}
    >
      <FormField
        label="Aktuelles Passwort"
        name="current"
        type="password"
        autoComplete="current-password"
      />
      <FormField
        label="Neues Passwort"
        name="new"
        type="password"
        autoComplete="new-password"
        minLength={MIN_PASSWORD_LENGTH}
        maxLength={128}
        hint={`Mindestens ${MIN_PASSWORD_LENGTH} Zeichen`}
      />
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      <Button type="submit" className="h-11" disabled={pending}>
        Passwort ändern
      </Button>
    </form>
  );
}
