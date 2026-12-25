"use client";

import "leaflet/dist/leaflet.css";

import type * as Leaflet from "leaflet";
import { useEffect, useRef, useState } from "react";

import { cn } from "~/lib/utils";

export type Point = { lat: number; lng: number };

export type Pin = Point & {
  id: string;
  title: string;
  /** Shown when the pin is tapped */
  links?: { text: string; onOpen: () => void }[];
};

type Loaded = {
  L: typeof Leaflet;
  map: Leaflet.Map;
  pins: Leaflet.LayerGroup;
};

const GERMANY: [number, number] = [51.2, 10.4];

const PIN =
  '<svg viewBox="0 0 24 32" width="30" height="40"><path d="M12 1C5.9 1 1 5.9 1 12c0 8 11 19 11 19s11-11 11-19C23 5.9 18.1 1 12 1Z" fill="var(--primary)" stroke="var(--primary-foreground)" stroke-width="1.5"/><circle cx="12" cy="12" r="4" fill="var(--primary-foreground)"/></svg>';

/** Built from elements and not from HTML, since names are free text */
function popup({ title, links = [] }: Pin) {
  const box = document.createElement("div");
  box.className = "grid gap-1 font-sans text-sm";
  const heading = document.createElement("strong");
  heading.textContent = title;
  box.append(heading);
  for (const { text, onOpen } of links) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "cursor-pointer py-1.5 text-left underline";
    button.textContent = text;
    button.addEventListener("click", onOpen);
    box.append(button);
  }
  return box;
}

/** Map by OpenStreetMap. The device loads it from the internet. */
export function PlaceMap({
  pins,
  focusId,
  view,
  onPick,
  className,
}: {
  pins: Pin[];
  /** Opens this pin at the start instead of showing all of them */
  focusId?: string;
  /** Moves the map there whenever it changes */
  view?: Point;
  onPick?: (point: Point) => void;
  className?: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState<Loaded>();
  const [failed, setFailed] = useState(false);
  const fitted = useRef(false);
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  });

  useEffect(() => {
    let stop: (() => void) | undefined;
    let stopped = false;
    // Leaflet only works in the browser
    import("leaflet")
      .then(({ default: L }) => {
        if (stopped || !container.current) return;
        const map = L.map(container.current).setView(GERMANY, 6);
        map.attributionControl.setPrefix(false);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution:
            '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>-Mitwirkende',
        }).addTo(map);
        map.on("click", ({ latlng }) => {
          if (!pick.current) return;
          // The picked pin must not make the map zoom
          fitted.current = true;
          const { lat, lng } = latlng.wrap();
          pick.current({ lat, lng });
        });
        const resize = new ResizeObserver(() => map.invalidateSize());
        resize.observe(container.current);
        stop = () => {
          resize.disconnect();
          map.remove();
        };
        fitted.current = false;
        setLoaded({ L, map, pins: L.layerGroup().addTo(map) });
      })
      .catch(() => setFailed(true));
    return () => {
      stopped = true;
      stop?.();
    };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const { L, map, pins: layer } = loaded;
    layer.clearLayers();
    const icon = L.divIcon({
      html: PIN,
      className: "",
      iconSize: [30, 40],
      iconAnchor: [15, 40],
      popupAnchor: [0, -36],
    });
    const markers = pins.map((pin) => {
      const marker = L.marker(pin, { icon, title: pin.title, alt: pin.title });
      if (pin.links) marker.bindPopup(popup(pin));
      return marker.addTo(layer);
    });
    // Only once, so that the map does not jump away while somebody uses it
    if (fitted.current || pins.length === 0) return;
    fitted.current = true;
    const index = pins.findIndex(({ id }) => id === focusId);
    if (index >= 0) {
      map.setView(pins[index]!, 14);
      markers[index]!.openPopup();
    } else {
      map.fitBounds(L.latLngBounds(pins), { padding: [50, 50], maxZoom: 13 });
    }
  }, [loaded, pins, focusId]);

  useEffect(() => {
    if (loaded && view) loaded.map.setView(view, 15);
  }, [loaded, view]);

  return (
    // isolate keeps the high z-indexes of Leaflet below dialogs
    <div className={cn("bg-muted relative isolate overflow-hidden", className)}>
      <div
        ref={container}
        role="region"
        aria-label="Karte"
        className={cn(
          "size-full",
          onPick && "[&.leaflet-grab]:cursor-crosshair",
        )}
      />
      {failed && (
        <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm">
          Die Karte konnte nicht geladen werden.
        </p>
      )}
    </div>
  );
}
