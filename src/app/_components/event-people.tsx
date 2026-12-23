"use client";

import { CheckIcon, UserPlusIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "~/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "~/components/ui/command";
import { api } from "~/trpc/react";
import { PersonAvatar } from "./person-avatar";
import { useSearch } from "./use-search";

/** Shows who is marked on an event and lets everybody mark more people. */
export function EventPeople({ eventId }: { eventId: string }) {
  const [open, setOpen] = useState(false);
  const tags = api.people.tags.useQuery({ eventId });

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
      <Button
        variant="outline"
        className="h-10 rounded-full px-4"
        onClick={() => setOpen(true)}
      >
        <UserPlusIcon /> Leute markieren
      </Button>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Leute markieren"
        description="Wähle aus, wer bei diesem Event dabei war"
      >
        <Picker eventId={eventId} />
      </CommandDialog>
    </div>
  );
}

function Picker({ eventId }: { eventId: string }) {
  const utils = api.useUtils();
  const { text, setText, result } = useSearch(true);
  const tags = api.people.tags.useQuery({ eventId });
  const options = {
    onError: () => toast.error("Das hat nicht geklappt."),
    onSettled: async () => {
      void utils.people.profile.invalidate();
      await utils.people.tags.invalidate({ eventId });
    },
  };
  const add = api.people.addTag.useMutation(options);
  const remove = api.people.removeTag.useMutation(options);
  const pending = add.isPending || remove.isPending;
  const people = result.data?.people ?? [];

  return (
    <Command shouldFilter={false} loop>
      <CommandInput
        value={text}
        onValueChange={setText}
        placeholder="Name suchen"
      />
      <CommandList>
        {result.isSuccess && people.length === 0 && (
          <p className="text-muted-foreground px-3 py-6 text-center text-sm">
            Niemand gefunden.
          </p>
        )}
        <CommandGroup>
          {people.map((person) => {
            const tag = tags.data?.find((row) => row.id === person.id);
            return (
              <CommandItem
                key={person.id}
                value={person.id}
                disabled={!tags.data || (tag && !tag.canRemove)}
                aria-checked={!!tag}
                onSelect={() => {
                  if (pending) return;
                  (tag ? remove : add).mutate({ eventId, userId: person.id });
                }}
              >
                <PersonAvatar person={person} />
                <span className="truncate font-medium">{person.name}</span>
                {tag && <CheckIcon className="ml-auto size-5" />}
              </CommandItem>
            );
          })}
        </CommandGroup>
      </CommandList>
    </Command>
  );
}
