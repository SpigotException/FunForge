"use client";

import { MapIcon, MapPinIcon, MapPinPlusIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "~/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { type EventItem } from "~/lib/types";
import { nasApi } from "./api";
import { eventColor } from "./map";
import { PlaceDialog } from "./place-dialog";

/** The places of an event, with a way to add and remove them */
export function EventPlaces({ event }: { event: EventItem }) {
  const utils = nasApi.useUtils();
  const [adding, setAdding] = useState(false);
  const places = nasApi.place.list.useQuery();
  const remove = nasApi.place.remove.useMutation({
    onError: () => toast.error("Der Ort konnte nicht entfernt werden."),
    onSettled: () => utils.place.list.invalidate(),
  });
  const own = useMemo(
    () => places.data?.filter(({ eventId }) => eventId === event.id) ?? [],
    [places.data, event.id],
  );
  const pins = useMemo(
    () =>
      own.map(({ id, name, lat, lng, eventNumber, photos }) => ({
        id,
        title: name,
        lat,
        lng,
        colors: [eventColor(eventNumber)],
        imageUrl: photos[0]?.thumbUrl,
      })),
    [own],
  );

  return (
    <div className="mt-5 flex flex-wrap items-center gap-2">
      {own.map((place) => (
        <DropdownMenu key={place.id}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="bg-muted hover:bg-accent h-10 max-w-full gap-2 rounded-full pr-4 pl-3"
            >
              <MapPinIcon />
              <span className="truncate">{place.name}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            <DropdownMenuItem asChild className="h-10">
              <Link href={`/map?place=${place.id}`}>
                <MapIcon /> Auf der Karte zeigen
              </Link>
            </DropdownMenuItem>
            {event.canEdit && (
              <DropdownMenuItem
                className="h-10"
                variant="destructive"
                onSelect={() =>
                  remove.mutate({ id: place.id, eventId: event.id })
                }
              >
                <Trash2Icon /> Ort entfernen
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ))}
      {event.canEdit && (
        <Button
          variant="outline"
          className="h-10 rounded-full px-4"
          onClick={() => setAdding(true)}
        >
          <MapPinPlusIcon /> Ort hinzufügen
        </Button>
      )}
      <PlaceDialog
        open={adding}
        onOpenChange={setAdding}
        eventId={event.id}
        places={pins}
      />
    </div>
  );
}
