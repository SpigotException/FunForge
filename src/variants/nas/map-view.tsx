"use client";

import { type inferRouterOutputs } from "@trpc/server";
import { ArrowLeftIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { Button } from "~/components/ui/button";
import { formatDay } from "~/lib/format";
import { nasApi } from "./api";
import { eventColor, type Pin, PlaceMap } from "./map";
import { type placeRouter } from "./places";

type Place = inferRouterOutputs<typeof placeRouter>["list"][number];
type Spot = Pin & { places: Place[] };

/** The places of all events on one map */
export function MapView() {
  // Kept as a place and not as a pin, since pins are built from the places
  const [selected, setSelected] = useState(useSearchParams().get("place"));
  const places = nasApi.place.list.useQuery(undefined, {
    // The core does not know this list, so new photos do not refresh it
    refetchOnMount: "always",
  });

  const spots = useMemo(() => {
    // Events at the same spot share a pin, otherwise only one could be tapped
    const byPosition = new Map<string, Spot>();
    for (const place of places.data ?? []) {
      const { id, name: title, lat, lng } = place;
      const key = `${lat.toFixed(5)},${lng.toFixed(5)}`;
      const spot = byPosition.get(key);
      const color = eventColor(place.eventNumber);
      if (spot) {
        spot.places.push(place);
        if (!spot.colors.includes(color)) spot.colors.push(color);
        spot.imageUrl ??= place.photos[0]?.thumbUrl;
      } else {
        byPosition.set(key, {
          id,
          title,
          lat,
          lng,
          colors: [color],
          imageUrl: place.photos[0]?.thumbUrl,
          places: [place],
        });
      }
    }
    return [...byPosition.values()];
  }, [places.data]);
  const spot = spots.find((spot) =>
    spot.places.some(({ id }) => id === selected),
  );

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
      <main className="relative min-h-0 flex-1">
        <PlaceMap
          pins={spots}
          selectedId={spot?.id}
          onSelect={setSelected}
          onTap={() => setSelected(null)}
          className="size-full"
        />
        {spot && (
          <SpotWindow
            key={spot.id}
            spot={spot}
            onClose={() => setSelected(null)}
          />
        )}
      </main>
    </div>
  );
}

/** Floats over the map and leaves the credits of the map visible */
function SpotWindow({ spot, onClose }: { spot: Spot; onClose: () => void }) {
  useEffect(() => {
    const onKey = ({ key }: KeyboardEvent) => {
      if (key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <section
      aria-label={spot.title}
      className="bg-popover/95 text-popover-foreground animate-in fade-in-0 slide-in-from-bottom-4 absolute inset-x-3 bottom-9 flex max-h-[55%] flex-col rounded-3xl shadow-2xl backdrop-blur-md sm:inset-x-auto sm:top-4 sm:right-4 sm:bottom-auto sm:max-h-[calc(100%-4rem)] sm:w-88"
    >
      <div className="flex items-center justify-between gap-2 pt-2 pr-2 pl-5">
        <h2 className="font-heading truncate text-lg font-bold">
          {spot.title}
        </h2>
        <Button
          variant="ghost"
          className="size-11 shrink-0 rounded-full"
          aria-label="Schließen"
          onClick={onClose}
        >
          <XIcon className="size-5" />
        </Button>
      </div>
      <div className="grid gap-5 overflow-y-auto px-5 pt-1 pb-5">
        {spot.places.map((place) => (
          <div key={place.id}>
            <Link
              href={`/events/${place.eventId}`}
              className="group flex items-start gap-2.5"
            >
              <span
                className="mt-1 size-3.5 shrink-0 rounded-full"
                style={{ background: eventColor(place.eventNumber) }}
              />
              <span className="min-w-0">
                <span className="block font-medium wrap-anywhere group-hover:underline">
                  {place.eventTitle}
                </span>
                <span className="text-muted-foreground block text-sm">
                  {formatDay(place.eventDate)}
                </span>
              </span>
            </Link>
            {place.photos.length > 0 ? (
              <ul className="mt-3 grid grid-cols-3 gap-1.5">
                {place.photos.map((photo, index) => (
                  <li key={photo.id}>
                    <Link
                      href={`/events/${place.eventId}?bild=${photo.id}`}
                      aria-label={`Bild ${index + 1} groß ansehen`}
                      className="bg-muted focus-visible:outline-ring block aspect-square overflow-hidden rounded-xl focus-visible:outline-3"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photo.thumbUrl}
                        alt=""
                        className="size-full object-cover transition-opacity hover:opacity-85"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground mt-2 text-sm">
                Noch keine Bilder.
              </p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
