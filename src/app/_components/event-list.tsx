"use client";

import { ImagesIcon, MapPinIcon, PlusIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import { dayAndMonth, formatDay, formatPhotoCount } from "~/lib/format";
import { type EventSummary } from "~/lib/types";
import { cn } from "~/lib/utils";
import { type CurrentUser } from "~/server/auth";
import { api } from "~/trpc/react";
import { EventDialog } from "./event-dialog";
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
        <div className="flex items-center gap-3">
          <Button
            className="hidden h-10 px-4 sm:inline-flex"
            onClick={() => setCreating(true)}
          >
            <PlusIcon /> Event erstellen
          </Button>
          <UserMenu user={user} />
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

        <ul className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {events.data?.map((event) => (
            <li key={event.id}>
              <EventCard event={event} />
            </li>
          ))}
        </ul>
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

function EventCard({ event }: { event: EventSummary }) {
  return (
    <Link
      href={`/events/${event.id}`}
      className="group focus-visible:outline-ring block rounded-2xl outline-offset-4 focus-visible:outline-2"
    >
      <div className="aspect-4/3 overflow-hidden rounded-2xl">
        <Cover event={event} />
      </div>
      <h2 className="font-heading mt-3 truncate text-xl font-bold group-hover:underline">
        {event.title}
      </h2>
      <div className="text-muted-foreground mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <span>{formatDay(event.date)}</span>
        {event.location && (
          <span className="flex min-w-0 items-center gap-1">
            <MapPinIcon className="size-3.5 shrink-0" />
            <span className="truncate">{event.location}</span>
          </span>
        )}
        <span className="flex items-center gap-1">
          <ImagesIcon className="size-3.5" />
          {formatPhotoCount(event.photoCount)}
        </span>
      </div>
    </Link>
  );
}

function Cover({ event }: { event: EventSummary }) {
  if (event.covers.length === 0) {
    const { day, month } = dayAndMonth(event.date);
    return (
      <div className="bg-primary text-primary-foreground font-heading flex h-full flex-col justify-end p-5">
        <span className="text-8xl leading-[0.85] font-extrabold tracking-tighter">
          {day}
        </span>
        <span className="mt-2 text-xl font-bold">{month}</span>
      </div>
    );
  }

  const collage = event.covers.length >= 3;
  return (
    <div
      className={cn(
        "bg-muted grid h-full gap-0.5",
        collage && "grid-cols-3 grid-rows-2",
      )}
    >
      {event.covers.slice(0, collage ? 3 : 1).map((photo, index) => (
        <div
          key={photo.id}
          className={cn(
            "min-h-0 overflow-hidden",
            collage && index === 0 && "col-span-2 row-span-2",
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.thumbUrl} alt="" className="size-full object-cover" />
        </div>
      ))}
    </div>
  );
}
