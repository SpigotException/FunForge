"use client";

import { LogOutIcon, UserPlusIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "~/components/ui/button";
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
      await utils.people.tags.invalidate({ eventId });
    },
  };
  const add = api.people.addTag.useMutation(options);
  const remove = api.people.removeTag.useMutation(options);
  const leave = api.people.removeTag.useMutation({
    onError: options.onError,
    onSuccess: () => {
      void utils.event.list.invalidate();
      router.replace("/");
    },
  });

  const canAdd = event.canEdit || !event.isPrivate;
  const me = tags.data?.find((person) => person.isMe);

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
      {!canAdd && me && (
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
        onToggle={(userId, adding) => {
          if (add.isPending || remove.isPending) return;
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
