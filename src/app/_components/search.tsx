"use client";

import { CalendarIcon, LockIcon, SearchIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";

import { Button } from "~/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "~/components/ui/command";
import { formatDay } from "~/lib/format";
import { HAS_ACCOUNTS } from "~/variant/features";
import { PersonAvatar } from "./person-avatar";
import { useSearch } from "./use-search";

const SUBJECT = HAS_ACCOUNTS ? "Nutzer oder Events" : "Events";

const OpenSearch = createContext<() => void>(() => undefined);

/** Search for people and events, on every page with Cmd+K or Ctrl+K */
export function SearchProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.key.toLowerCase() !== "k" ||
        !(event.metaKey || event.ctrlKey) ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      event.preventDefault();
      setOpen((value) => !value);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <OpenSearch value={() => setOpen(true)}>
      {children}
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Suche"
        description={`${SUBJECT} suchen`}
      >
        <Results onDone={() => setOpen(false)} />
      </CommandDialog>
    </OpenSearch>
  );
}

export function SearchButton() {
  const open = useContext(OpenSearch);
  return (
    <Button
      variant="ghost"
      className="size-11"
      onClick={open}
      aria-label="Suchen"
      title="Suchen (Cmd/Strg + K)"
    >
      <SearchIcon className="size-5" />
    </Button>
  );
}

function Results({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const { text, setText, result } = useSearch();
  const { events = [] } = result.data ?? {};
  const people = HAS_ACCOUNTS ? (result.data?.people ?? []) : [];
  const go = (path: string) => {
    onDone();
    router.push(path);
  };

  return (
    <Command shouldFilter={false} loop>
      <CommandInput
        value={text}
        onValueChange={setText}
        placeholder={`${SUBJECT} suchen`}
      />
      <CommandList>
        {result.isError && <Hint>Die Suche hat nicht geklappt.</Hint>}
        {result.isSuccess && people.length + events.length === 0 && (
          <Hint>Nichts gefunden.</Hint>
        )}
        {people.length > 0 && (
          <CommandGroup heading="Nutzer">
            {people.map((person) => (
              <CommandItem
                key={person.id}
                value={`person-${person.id}`}
                onSelect={() => go(`/u/${person.id}`)}
              >
                <PersonAvatar person={person} />
                <span className="min-w-0">
                  <span className="block truncate font-medium">
                    {person.name}
                  </span>
                  <span className="text-muted-foreground block text-sm">
                    {person.code}
                  </span>
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {events.length > 0 && (
          <CommandGroup heading="Events">
            {events.map((event) => (
              <CommandItem
                key={event.id}
                value={`event-${event.id}`}
                onSelect={() => go(`/events/${event.id}`)}
              >
                <span className="bg-primary text-primary-foreground flex size-9 shrink-0 items-center justify-center rounded-lg">
                  {event.isPrivate ? (
                    <LockIcon className="size-4" />
                  ) : (
                    <CalendarIcon className="size-4" />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-medium">
                    {event.title}
                  </span>
                  <span className="text-muted-foreground block truncate text-sm">
                    {[
                      event.isPrivate && "Privat",
                      formatDay(event.date),
                      event.location,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </Command>
  );
}

const Hint = ({ children }: { children: React.ReactNode }) => (
  <p className="text-muted-foreground px-3 py-6 text-center text-sm">
    {children}
  </p>
);
