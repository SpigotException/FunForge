"use client";

import { PlusIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import { type EventSummary } from "~/lib/types";
import { type CurrentUser } from "~/variant/auth";
import { api } from "~/trpc/react";
import { GROUP_EVENTS_BY_YEAR, HAS_ACCOUNTS } from "~/variant/features";
import { HeaderSlot } from "~/variant/slots";
import { EventCard } from "./event-card";
import { EventDialog } from "./event-dialog";
import { NotificationBell } from "./notifications";
import { SearchButton } from "./search";
import { UserMenu } from "./user-menu";

export function EventList({ user }: { user: CurrentUser }) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const events = api.event.list.useQuery();
  const isEmpty = events.data?.length === 0;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-32 sm:px-6 sm:pb-16">
      <header className="flex h-16 items-center justify-between sm:h-20">
        <span className="font-heading text-xl font-extrabold tracking-tight">
          FunForge
        </span>
        <div className="flex items-center gap-1">
          <HeaderSlot />
          <SearchButton />
          {HAS_ACCOUNTS && <NotificationBell />}
          <Button
            className="mx-2 hidden h-10 px-4 sm:inline-flex"
            onClick={() => setCreating(true)}
          >
            <PlusIcon /> Event erstellen
          </Button>
          {HAS_ACCOUNTS && <UserMenu user={user} />}
        </div>
      </header>

      <main>
        <h1 className="font-heading pt-4 pb-6 text-4xl font-extrabold tracking-tight sm:pt-8 sm:pb-8 sm:text-6xl">
          Events
        </h1>

        {events.isPending && (
          <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((key) => (
              <Skeleton key={key} className="aspect-4/3 rounded-2xl" />
            ))}
          </div>
        )}

        {events.isError && (
          <p className="text-muted-foreground max-w-prose">
            Die Events konnten nicht geladen werden. Lade die Seite neu oder
            versuch es später noch einmal.
          </p>
        )}

        {isEmpty && (
          <div className="bg-muted flex flex-col items-start gap-5 rounded-2xl p-6 sm:p-10">
            <p className="max-w-md text-lg text-pretty">
              Noch keine Events. Leg eins an und füge die Bilder vom Handy oder
              Computer hinzu.
            </p>
            <Button className="h-11 px-5" onClick={() => setCreating(true)}>
              <PlusIcon /> Erstes Event erstellen
            </Button>
          </div>
        )}

        {GROUP_EVENTS_BY_YEAR ? (
          <div className="flex flex-col gap-12">
            {groupByYear(events.data ?? []).map(([year, items]) => (
              <section key={year} aria-labelledby={`year-${year}`}>
                <h2
                  id={`year-${year}`}
                  className="font-heading pb-4 text-2xl font-extrabold tracking-tight sm:text-3xl"
                >
                  {year}
                </h2>
                <EventGrid events={items} />
              </section>
            ))}
          </div>
        ) : (
          <EventGrid events={events.data ?? []} />
        )}
      </main>

      {!isEmpty && (
        <div className="fixed inset-x-0 bottom-0 z-10 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:hidden">
          <Button
            className="h-13 w-full rounded-2xl text-base shadow-lg"
            onClick={() => setCreating(true)}
          >
            <PlusIcon className="size-5" /> Event erstellen
          </Button>
        </div>
      )}

      <EventDialog
        open={creating}
        onOpenChange={setCreating}
        onSaved={(event) => router.push(`/events/${event.id}`)}
      />
    </div>
  );
}

function EventGrid({ events }: { events: EventSummary[] }) {
  return (
    <ul className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
      {events.map((event) => (
        <li key={event.id}>
          <EventCard event={event} />
        </li>
      ))}
    </ul>
  );
}

/** Keeps the order of the list, which is newest first */
function groupByYear(events: EventSummary[]) {
  const years = new Map<string, EventSummary[]>();
  for (const event of events) {
    const year = event.date.slice(0, 4);
    years.set(year, [...(years.get(year) ?? []), event]);
  }
  return [...years];
}
