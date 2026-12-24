"use client";

import { LogOutIcon, UserCogIcon, UserIcon, UsersIcon } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

import { Button } from "~/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { authClient } from "~/lib/auth-client";
import { type CurrentUser } from "~/variant/auth";
import { PersonAvatar } from "./person-avatar";

export function UserMenu({ user }: { user: CurrentUser }) {
  const signOut = async () => {
    const { data, error } = await authClient.signOut({
      callbackURL: "/",
      disableRedirect: true,
    });
    if (error) toast.error("Abmelden hat nicht geklappt.");
    // Also ends the session at Zitadel, which then leads back here
    else window.location.assign(data.url ?? "/");
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="size-11 rounded-full p-0"
          aria-label="Dein Konto"
        >
          <PersonAvatar person={user} />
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
        <DropdownMenuItem asChild className="h-10">
          <Link href={`/u/${user.id}`}>
            <UserIcon /> Meine Seite
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="h-10">
          <Link href="/groups">
            <UsersIcon /> Gruppen
          </Link>
        </DropdownMenuItem>
        {user.isAdmin && (
          <DropdownMenuItem asChild className="h-10">
            <Link href="/admin">
              <UserCogIcon /> Nutzerverwaltung
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem className="h-10" onSelect={() => void signOut()}>
          <LogOutIcon /> Abmelden
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
