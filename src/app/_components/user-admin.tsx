"use client";

import {
  ArrowLeftIcon,
  BanIcon,
  EllipsisIcon,
  SearchIcon,
  ShieldCheckIcon,
  ShieldOffIcon,
  Trash2Icon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { Avatar, AvatarFallback } from "~/components/ui/avatar";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { Input } from "~/components/ui/input";
import { Skeleton } from "~/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { authClient, authMessage } from "~/lib/auth-client";
import { formatBytes, formatPhotoCount, initials } from "~/lib/format";
import { type CurrentUser } from "~/server/auth";
import { api, type RouterOutputs } from "~/trpc/react";
import { ConfirmDelete } from "./confirm-delete";
import { UserMenu } from "./user-menu";

type User = RouterOutputs["admin"]["overview"]["users"][number];
type AuthResult = {
  error: { code?: string; status: number } | null;
};

export function UserAdmin({ user: me }: { user: CurrentUser }) {
  const utils = api.useUtils();
  const overview = api.admin.overview.useQuery();
  const [search, setSearch] = useState("");
  const [deleting, setDeleting] = useState<User>();

  const run = async (done: string, change: () => Promise<AuthResult>) => {
    try {
      const { error } = await change();
      if (error) toast.error(authMessage(error));
      else toast.success(done);
    } catch {
      toast.error("Das hat nicht geklappt. Prüfe deine Verbindung.");
    } finally {
      void utils.admin.overview.invalidate();
    }
  };

  const actions = {
    setRole: (user: User) =>
      void run(
        user.isAdmin
          ? `${user.name} ist kein Admin mehr`
          : `${user.name} ist jetzt Admin`,
        () =>
          authClient.admin.setRole({
            userId: user.id,
            role: user.isAdmin ? "user" : "admin",
          }),
      ),
    setBanned: (user: User) =>
      void run(
        user.isBanned
          ? `${user.name} ist entsperrt`
          : `${user.name} ist gesperrt und abgemeldet`,
        () =>
          user.isBanned
            ? authClient.admin.unbanUser({ userId: user.id })
            : authClient.admin.banUser({ userId: user.id }),
      ),
    delete: setDeleting,
  };

  const term = search.trim().toLowerCase();
  const users = overview.data?.users.filter((user) =>
    `${user.name} ${user.email}`.toLowerCase().includes(term),
  );

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
      <header className="flex h-16 items-center justify-between sm:h-20">
        <Button asChild variant="ghost" className="-ml-3 h-11 px-3">
          <Link href="/">
            <ArrowLeftIcon /> Events
          </Link>
        </Button>
        <UserMenu user={me} />
      </header>

      <main>
        <h1 className="font-heading pt-2 text-4xl font-extrabold tracking-tight sm:text-5xl">
          Nutzer
        </h1>

        {overview.isPending && (
          <div className="mt-8 grid gap-3">
            {[0, 1, 2].map((key) => (
              <Skeleton key={key} className="h-16 rounded-xl" />
            ))}
          </div>
        )}

        {overview.isError && (
          <p className="text-muted-foreground mt-6">
            Die Nutzer konnten nicht geladen werden. Lade die Seite neu.
          </p>
        )}

        {overview.data && (
          <>
            <p className="text-muted-foreground mt-3">
              {overview.data.users.length === 1
                ? "1 Konto"
                : `${overview.data.users.length} Konten`}
              , {formatBytes(overview.data.usedBytes)} von{" "}
              {formatBytes(overview.data.limitBytes)} Bildspeicher belegt
            </p>

            <div className="relative mt-6 mb-4 sm:max-w-sm">
              <SearchIcon className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
              <Input
                type="search"
                aria-label="Nutzer suchen"
                placeholder="Name oder E-Mail suchen"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="h-11 pl-9 text-base sm:text-sm"
              />
            </div>

            {users?.length === 0 && (
              <p className="text-muted-foreground py-6">
                Kein Konto passt zu dieser Suche.
              </p>
            )}

            {/* Cards on phones, a table where there is room for columns */}
            <ul className="grid gap-3 md:hidden">
              {users?.map((user) => (
                <li key={user.id}>
                  <Card size="sm">
                    <CardContent className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <Identity user={user} />
                        <p className="text-muted-foreground mt-3 text-sm">
                          Seit {formatDate(user.createdAt)}, {eventCount(user)},{" "}
                          {formatPhotoCount(user.photoCount)}
                        </p>
                      </div>
                      {user.id !== me.id && (
                        <Actions user={user} actions={actions} />
                      )}
                    </CardContent>
                  </Card>
                </li>
              ))}
            </ul>

            {!!users?.length && (
              <div className="hidden rounded-xl border md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-4">Nutzer</TableHead>
                      <TableHead>Dabei seit</TableHead>
                      <TableHead className="text-right">Events</TableHead>
                      <TableHead className="text-right">Bilder</TableHead>
                      <TableHead className="text-right">Speicher</TableHead>
                      <TableHead className="w-16">
                        <span className="sr-only">Aktionen</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((user) => (
                      <TableRow key={user.id}>
                        <TableCell className="max-w-80 py-3 pl-4">
                          <Identity user={user} />
                        </TableCell>
                        <TableCell>{formatDate(user.createdAt)}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {user.eventCount}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {user.photoCount}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatBytes(user.photoBytes)}
                        </TableCell>
                        <TableCell>
                          {user.id !== me.id && (
                            <Actions user={user} actions={actions} />
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </>
        )}
      </main>

      <ConfirmDelete
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(undefined)}
        title="Konto löschen?"
        description={`Das Konto von ${deleting?.name} wird hier gelöscht, bei Zitadel bleibt es bestehen. Events und Bilder bleiben erhalten. Wer nicht mehr reinkommen soll, muss gesperrt werden.`}
        action="Konto löschen"
        onConfirm={() => {
          const user = deleting;
          if (!user) return;
          void run(`Konto von ${user.name} gelöscht`, () =>
            authClient.admin.removeUser({ userId: user.id }),
          );
        }}
      />
    </div>
  );
}

const formatDate = (date: Date) =>
  date.toLocaleDateString("de-DE", { dateStyle: "medium" });

const eventCount = ({ eventCount: count }: User) =>
  count === 1 ? "1 Event" : `${count} Events`;

function Identity({ user }: { user: User }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar className="size-10">
        <AvatarFallback className="text-foreground font-medium">
          {initials(user.name)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="truncate font-medium">{user.name}</span>
          {user.isAdmin && <Badge>Admin</Badge>}
          {user.isBanned && <Badge variant="destructive">Gesperrt</Badge>}
        </div>
        <span className="text-muted-foreground block truncate text-sm">
          {user.email}
        </span>
      </div>
    </div>
  );
}

function Actions({
  user,
  actions,
}: {
  user: User;
  actions: Record<"setRole" | "setBanned" | "delete", (user: User) => void>;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="size-11"
          aria-label={`${user.name} verwalten`}
        >
          <EllipsisIcon className="size-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem
          className="h-10"
          onSelect={() => actions.setRole(user)}
        >
          {user.isAdmin ? <ShieldOffIcon /> : <ShieldCheckIcon />}
          {user.isAdmin ? "Adminrechte entziehen" : "Zum Admin machen"}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="h-10"
          onSelect={() => actions.setBanned(user)}
        >
          <BanIcon /> {user.isBanned ? "Entsperren" : "Sperren"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="h-10"
          variant="destructive"
          onSelect={() => actions.delete(user)}
        >
          <Trash2Icon /> Konto löschen
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
