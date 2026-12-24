"use client";

import { LogOutIcon, UserPlusIcon, UsersIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "~/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { type EventItem } from "~/lib/types";
import { api } from "~/trpc/react";
import { ConfirmDelete } from "./confirm-delete";
import { PeoplePicker } from "./people-picker";
import { PersonAvatar } from "./person-avatar";

/**
 * Shows who is marked on an event. In a private event these are the people
 * who may see it, so only its editors can add somebody.
 */
export function EventPeople({ event }: { event: EventItem }) {
  const router = useRouter();
  const utils = api.useUtils();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const eventId = event.id;
  const tags = api.people.tags.useQuery({ eventId });
  const options = {
    onError: () => toast.error("Das hat nicht geklappt."),
    onSettled: async () => {
      void utils.people.profile.invalidate();
      void utils.photo.details.invalidate();
      await Promise.all([
        utils.people.tags.invalidate({ eventId }),
        utils.group.ofEvent.invalidate({ eventId }),
      ]);
    },
  };
  const add = api.people.addTag.useMutation(options);
  const remove = api.people.removeTag.useMutation(options);
  const addGroup = api.group.addToEvent.useMutation(options);
  const removeGroup = api.group.removeFromEvent.useMutation(options);
  const leave = api.people.removeTag.useMutation({
    onError: options.onError,
    onSuccess: () => {
      void utils.event.list.invalidate();
      router.replace("/");
    },
  });

  const canAdd = event.canEdit || !event.isPrivate;
  const eventGroups = api.group.ofEvent.useQuery(
    { eventId },
    { enabled: event.isPrivate },
  );
  const shownGroups = event.isPrivate ? (eventGroups.data ?? []) : [];
  const myGroups = api.group.list.useQuery(undefined, {
    enabled: event.isPrivate && event.canEdit,
  });
  // Only own groups can be added, but every group can be taken out
  const offeredGroups = [
    ...(myGroups.data?.filter(({ canEdit }) => canEdit) ?? []),
    ...shownGroups.filter(
      ({ id }) =>
        !myGroups.data?.some((group) => group.canEdit && group.id === id),
    ),
  ];
  const isBusy = [add, remove, addGroup, removeGroup].some(
    ({ isPending }) => isPending,
  );

  const me = tags.data?.find((person) => person.isMe);
  // Whoever is in through a group would still see the event after leaving
  const canLeave =
    !canAdd &&
    me &&
    eventGroups.isSuccess &&
    !shownGroups.some(({ members }) => members.some(({ id }) => id === me.id));

  return (
    <div className="mt-5 flex flex-wrap items-center gap-2">
      {tags.data?.map((person) => (
        <Link
          key={person.id}
          href={`/u/${person.id}`}
          className="bg-muted hover:bg-accent focus-visible:outline-ring flex h-10 max-w-full items-center gap-2 rounded-full pr-4 pl-1 text-sm font-medium outline-offset-2 focus-visible:outline-2"
        >
          <PersonAvatar person={person} className="size-8" />
          <span className="truncate">{person.name}</span>
        </Link>
      ))}
      {shownGroups.map((group) => (
        <DropdownMenu key={group.id}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="bg-muted hover:bg-accent h-10 max-w-full gap-2 rounded-full pr-4 pl-3"
              aria-label={`Gruppe ${group.name}, Mitglieder ansehen`}
            >
              <UsersIcon />
              <span className="truncate">{group.name}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="max-h-80 w-60">
            {group.members.map((person) => (
              <DropdownMenuItem key={person.id} asChild className="h-11">
                <Link href={`/u/${person.id}`}>
                  <PersonAvatar person={person} className="size-8" />
                  <span className="truncate">{person.name}</span>
                </Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ))}
      {canAdd && (
        <Button
          variant="outline"
          className="h-10 rounded-full px-4"
          onClick={() => setOpen(true)}
        >
          <UserPlusIcon />{" "}
          {event.isPrivate ? "Leute hinzufügen" : "Leute markieren"}
        </Button>
      )}
      {canLeave && (
        <Button
          variant="ghost"
          className="h-10 rounded-full px-4"
          onClick={() => setLeaving(true)}
        >
          <LogOutIcon /> Event verlassen
        </Button>
      )}
      <PeoplePicker
        open={open}
        onOpenChange={setOpen}
        title={event.isPrivate ? "Leute hinzufügen" : "Leute markieren"}
        tags={tags.data}
        groups={
          event.isPrivate
            ? {
                all: offeredGroups,
                added: shownGroups,
                onToggle: (groupId, adding) => {
                  if (isBusy) return;
                  (adding ? addGroup : removeGroup).mutate({
                    eventId,
                    groupId,
                  });
                },
              }
            : undefined
        }
        onToggle={(userId, adding) => {
          if (isBusy) return;
          (adding ? add : remove).mutate({ eventId, userId });
        }}
      />
      <ConfirmDelete
        open={leaving}
        onOpenChange={setLeaving}
        title="Event verlassen?"
        description={`„${event.title}“ ist privat. Du siehst es erst wieder, wenn dich jemand neu hinzufügt.`}
        action="Verlassen"
        onConfirm={() => me && leave.mutate({ eventId, userId: me.id })}
      />
    </div>
  );
}
