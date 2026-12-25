"use client";

import "leaflet/dist/leaflet.css";

import type * as Leaflet from "leaflet";
import { useEffect, useRef, useState } from "react";

import { cn } from "~/lib/utils";

export type Point = { lat: number; lng: number };

export type Pin = Point & {
  id: string;
  title: string;
  /** One for each event at this spot */
  colors: string[];
  imageUrl?: string;
};

/** Neighbouring numbers get very different colors */
export const eventColor = (number: number) =>
  `oklch(0.66 0.2 ${((number - 1) * 137.5 + 25) % 360})`;

type Loaded = {
  L: typeof Leaflet;
  map: Leaflet.Map;
  pins: Leaflet.LayerGroup;
};

const GERMANY: [number, number] = [51.2, 10.4];

const MAP_PIN =
  '<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" class="size-7"><path d="M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.2 4 15 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>';

/** A photo in a frame with the color of its event, like in photo apps */
function markerElement({ colors, imageUrl }: Pin) {
  const share = 100 / colors.length;
  const frame = document.createElement("div");
  frame.className =
    "relative size-14 rounded-2xl p-1 shadow-lg transition-transform hover:scale-110";
  frame.style.background =
    colors.length === 1
      ? colors[0]!
      : `conic-gradient(${colors
          .map((color, i) => `${color} ${i * share}% ${(i + 1) * share}%`)
          .join(", ")})`;
  const tip = document.createElement("div");
  tip.className =
    "absolute -bottom-1 left-1/2 size-3 -translate-x-1/2 rotate-45";
  // The lower middle of the frame, where the tip continues it
  tip.style.background = colors[Math.floor(colors.length / 2)]!;
  frame.append(tip);
  if (imageUrl) {
    const image = document.createElement("img");
    image.src = imageUrl;
    image.alt = "";
    image.className =
      "relative size-full! rounded-xl border-2 border-white object-cover";
    frame.append(image);
  } else {
    const empty = document.createElement("div");
    empty.className = "relative flex size-full items-center justify-center";
    empty.innerHTML = MAP_PIN;
    frame.append(empty);
  }
  return frame;
}

/** Map by OpenStreetMap. The device loads it from the internet. */
export function PlaceMap({
  pins,
  selectedId,
  view,
  onTap,
  onSelect,
  className,
}: {
  pins: Pin[];
  /** This pin stays visible next to the window */
  selectedId?: string;
  /** Moves the map there whenever it changes */
  view?: Point;
  /** A tap beside the pins */
  onTap: (point: Point) => void;
  onSelect?: (id: string) => void;
  className?: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState<Loaded>();
  const [failed, setFailed] = useState(false);
  const fitted = useRef(false);
  const latest = useRef({ onTap, onSelect, selectedId });
  useEffect(() => {
    latest.current = { onTap, onSelect, selectedId };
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
          // A picked pin must not make the map zoom
          fitted.current = true;
          const { lat, lng } = latlng.wrap();
          latest.current.onTap({ lat, lng });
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
    for (const pin of pins) {
      const marker = L.marker(pin, {
        icon: L.divIcon({
          html: markerElement(pin),
          className: "",
          iconSize: [56, 56],
          iconAnchor: [28, 62],
        }),
        title: pin.title,
        alt: pin.title,
        riseOnHover: true,
      });
      const select = () => latest.current.onSelect?.(pin.id);
      marker.on("click", select);
      marker.on("keydown", ({ originalEvent }) => {
        if (originalEvent.key === "Enter") select();
      });
      marker.addTo(layer);
    }
    const selected = pins.find(({ id }) => id === latest.current.selectedId);
    // Only once, so that the map does not jump away while somebody uses it
    if (!fitted.current && pins.length > 0) {
      fitted.current = true;
      if (selected) map.setView(selected, 14);
      else {
        map.fitBounds(L.latLngBounds(pins), {
          paddingTopLeft: [50, 80],
          paddingBottomRight: [50, 50],
          maxZoom: 13,
        });
      }
    }
  }, [loaded, pins]);

  useEffect(() => {
    const selected = pins.find(({ id }) => id === selectedId);
    if (!loaded || !selected) return;
    const { x, y } = loaded.map.getSize();
    // Room for the window: below on phones, on the right on bigger screens
    loaded.map.panInside(selected, {
      paddingTopLeft: [40, 80],
      paddingBottomRight: x < 640 ? [40, y * 0.6] : [400, 40],
    });
  }, [loaded, pins, selectedId]);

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
        className="size-full"
      />
      {failed && (
        <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm">
          Die Karte konnte nicht geladen werden.
        </p>
      )}
    </div>
  );
}
