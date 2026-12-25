"use client";

import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";

import { Button } from "~/components/ui/button";
import { formatDay } from "~/lib/format";
import { nasApi } from "./api";
import { type Pin, PlaceMap } from "./map";

/** The places of all events on one map */
export function MapView() {
  const router = useRouter();
  const wanted = useSearchParams().get("place");
  const places = nasApi.place.list.useQuery();

  const { pins, focusId } = useMemo(() => {
    // Events at the same spot share a pin, otherwise only one could be tapped
    const spots = new Map<string, Pin & { links: NonNullable<Pin["links"]> }>();
    let focusId: string | undefined;
    for (const place of places.data ?? []) {
      const key = `${place.lat.toFixed(5)},${place.lng.toFixed(5)}`;
      const { id, name: title, lat, lng } = place;
      const spot = spots.get(key) ?? { id, title, lat, lng, links: [] };
      spot.links.push({
        text: `${place.eventTitle}, ${formatDay(place.eventDate)}`,
        onOpen: () => router.push(`/events/${place.eventId}`),
      });
      spots.set(key, spot);
      if (id === wanted) focusId = spot.id;
    }
    return { pins: [...spots.values()], focusId };
  }, [places.data, router, wanted]);

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex h-16 shrink-0 items-center gap-2 px-2 sm:px-4">
        <Button asChild variant="ghost" className="h-11 px-3">
          <Link href="/">
            <ArrowLeftIcon /> Events
          </Link>
        </Button>
        <h1 className="font-heading text-xl font-extrabold tracking-tight">
          Karte
        </h1>
      </header>
      {(places.isError || places.data?.length === 0) && (
        <p className="text-muted-foreground px-5 pb-4">
          {places.isError
            ? "Die Orte konnten nicht geladen werden. Lade die Seite neu."
            : "Noch keine Orte. Öffne ein Event und tippe auf „Ort hinzufügen“."}
        </p>
      )}
      <main className="min-h-0 flex-1">
        <PlaceMap pins={pins} focusId={focusId} className="size-full" />
      </main>
    </div>
  );
}
