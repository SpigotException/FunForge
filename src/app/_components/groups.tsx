"use client";

import {
  ArrowLeftIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  UserPlusIcon,
  XIcon,
} from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { toast } from "sonner";

import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Skeleton } from "~/components/ui/skeleton";
import { type Group, type Person } from "~/lib/types";
import { type CurrentUser } from "~/variant/auth";
import { api } from "~/trpc/react";
import { ConfirmDelete } from "./confirm-delete";
import { NotificationBell } from "./notifications";
import { PeoplePicker } from "./people-picker";
import { PersonAvatar } from "./person-avatar";
import { SearchButton } from "./search";
import { UserMenu } from "./user-menu";

/** The groups that the user belongs to. Its creator can change a group. */
export function Groups({ user }: { user: CurrentUser }) {
  const utils = api.useUtils();
  const groups = api.group.list.useQuery();
  const [editing, setEditing] = useState<Group | "new">();
  const [deleting, setDeleting] = useState<Group>();
  const remove = api.group.delete.useMutation({
    onSuccess: () => utils.invalidate(),
    onError: () => toast.error("Die Gruppe konnte nicht gelöscht werden."),
  });

  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 sm:px-6">
      <header className="flex h-16 items-center justify-between sm:h-20">
        <Button asChild variant="ghost" className="-ml-3 h-11 px-3">
          <Link href="/">
            <ArrowLeftIcon /> Events
          </Link>
        </Button>
        <div className="flex items-center gap-1">
          <SearchButton />
          <NotificationBell />
          <UserMenu user={user} />
        </div>
      </header>

      <main>
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 sm:pt-4">
          <h1 className="font-heading text-4xl font-extrabold tracking-tight">
            Gruppen
          </h1>
          <Button className="h-11 px-5" onClick={() => setEditing("new")}>
            <PlusIcon /> Gruppe erstellen
          </Button>
        </div>

        {groups.isPending && <Skeleton className="mt-6 h-32 rounded-2xl" />}
        {groups.isError && (
          <p className="text-muted-foreground mt-6">
            Die Gruppen konnten nicht geladen werden. Lade die Seite neu.
          </p>
        )}
        {groups.data?.length === 0 && (
          <p className="text-muted-foreground mt-6 max-w-prose">
            Noch keine Gruppen. Mit einer Gruppe fügst du mehrere Leute auf
            einmal zu einem privaten Event hinzu.
          </p>
        )}
        <ul className="mt-6 grid gap-4">
          {groups.data?.map((group) => (
            <li key={group.id} className="rounded-2xl border p-4 sm:p-5">
              <div className="flex items-center gap-1">
                <h2 className="font-heading min-w-0 flex-1 truncate text-xl font-bold">
                  {group.name}
                </h2>
                {group.canEdit && (
                  <>
                    <Button
                      variant="ghost"
                      className="size-11"
                      aria-label={`${group.name} bearbeiten`}
                      onClick={() => setEditing(group)}
                    >
                      <PencilIcon />
                    </Button>
                    <Button
                      variant="ghost"
                      className="size-11"
                      aria-label={`${group.name} löschen`}
                      onClick={() => setDeleting(group)}
                    >
                      <Trash2Icon />
                    </Button>
                  </>
                )}
              </div>
              <ul className="mt-3 flex flex-wrap gap-2">
                {group.members.map((person) => (
                  <li key={person.id} className="max-w-full">
                    <Link
                      href={`/u/${person.id}`}
                      className="bg-muted hover:bg-accent focus-visible:outline-ring flex h-10 items-center gap-2 rounded-full pr-4 pl-1 text-sm font-medium outline-offset-2 focus-visible:outline-2"
                    >
                      <PersonAvatar person={person} className="size-8" />
                      <span className="truncate">{person.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </main>

      <Dialog
        open={!!editing}
        onOpenChange={(open) => !open && setEditing(undefined)}
      >
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-5 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">
              {editing === "new" ? "Neue Gruppe" : "Gruppe bearbeiten"}
            </DialogTitle>
            <DialogDescription>
              Die Mitglieder sehen alle privaten Events, zu denen die Gruppe
              hinzugefügt ist.
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <GroupForm
              group={editing === "new" ? undefined : editing}
              user={user}
              onSaved={() => setEditing(undefined)}
            />
          )}
        </DialogContent>
      </Dialog>
      <ConfirmDelete
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(undefined)}
        title="Gruppe löschen?"
        description={`Wer nur über „${deleting?.name}“ in einem privaten Event ist, sieht es danach nicht mehr.`}
        action="Gruppe löschen"
        onConfirm={() => deleting && remove.mutate({ id: deleting.id })}
      />
    </div>
  );
}

function GroupForm({
  group,
  user,
  onSaved,
}: {
  group?: Group;
  user: CurrentUser;
  onSaved: () => void;
}) {
  const id = useId();
  const utils = api.useUtils();
  const [members, setMembers] = useState<Person[]>(group?.members ?? [user]);
  const [picking, setPicking] = useState(false);
  const save = api.group.save.useMutation({
    onSuccess: () => {
      // Also changes who is in which event
      void utils.invalidate();
      onSaved();
    },
    onError: () => toast.error("Die Gruppe konnte nicht gespeichert werden."),
  });
  const without = (userId: string) =>
    members.filter((person) => person.id !== userId);

  return (
    <form
      className="grid gap-4"
      onSubmit={(submit) => {
        submit.preventDefault();
        const data = new FormData(submit.currentTarget);
        const name = (data.get("name") as string).trim();
        if (!name) {
          submit.currentTarget.querySelector("input")?.focus();
          return;
        }
        save.mutate({
          id: group?.id,
          name,
          memberIds: members.map((person) => person.id),
        });
      }}
    >
      <div className="grid gap-2">
        <Label htmlFor={`${id}-name`}>Name</Label>
        <Input
          id={`${id}-name`}
          name="name"
          required
          maxLength={80}
          autoComplete="off"
          defaultValue={group?.name}
          placeholder="z. B. Familie"
          className="h-11 text-base sm:text-sm"
        />
      </div>
      <div className="grid gap-2">
        <span className="text-sm font-medium">Mitglieder</span>
        <ul className="flex flex-wrap gap-2">
          {members.map((person) => (
            <li
              key={person.id}
              className="bg-muted flex h-10 max-w-full items-center gap-2 rounded-full pr-1 pl-1 text-sm font-medium"
            >
              <PersonAvatar person={person} className="size-8" />
              <span className="truncate">{person.name}</span>
              {person.id === user.id ? (
                <span className="w-2" />
              ) : (
                <Button
                  type="button"
                  variant="ghost"
                  className="size-8 rounded-full"
                  aria-label={`${person.name} entfernen`}
                  onClick={() => setMembers(without(person.id))}
                >
                  <XIcon />
                </Button>
              )}
            </li>
          ))}
          <li>
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-full px-4"
              onClick={() => setPicking(true)}
            >
              <UserPlusIcon /> Leute auswählen
            </Button>
          </li>
        </ul>
      </div>
      <PeoplePicker
        open={picking}
        onOpenChange={setPicking}
        title="Leute auswählen"
        tags={members.map((person) => ({
          ...person,
          isMe: person.id === user.id,
          canRemove: person.id !== user.id,
        }))}
        onToggle={(userId, add, person) =>
          setMembers(add ? [...members, person] : without(userId))
        }
      />
      <Button type="submit" disabled={save.isPending} className="h-11">
        {group ? "Änderungen speichern" : "Gruppe erstellen"}
      </Button>
    </form>
  );
}
