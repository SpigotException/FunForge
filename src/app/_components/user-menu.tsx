"use client";

import { LogOutIcon, UsersIcon } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

import { Avatar, AvatarFallback } from "~/components/ui/avatar";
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
import { initials } from "~/lib/format";
import { type CurrentUser } from "~/server/auth";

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
        <DropdownMenuItem className="h-10" onSelect={() => void signOut()}>
          <LogOutIcon /> Abmelden
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
