import { ImagesIcon, LockIcon, MapPinIcon } from "lucide-react";
import Link from "next/link";

import { dayAndMonth, formatDay, formatPhotoCount } from "~/lib/format";
import { type EventSummary } from "~/lib/types";
import { cn } from "~/lib/utils";

export function EventCard({ event }: { event: EventSummary }) {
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
        {event.isPrivate && (
          <span className="text-foreground flex items-center gap-1 font-medium">
            <LockIcon className="size-3.5" /> Privat
          </span>
        )}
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
