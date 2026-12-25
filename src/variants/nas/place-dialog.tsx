"use client";

import { SearchIcon } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { nasApi } from "./api";
import { type Pin, PlaceMap, type Point } from "./map";
import { type FoundPlace, searchPlaces } from "./search-places";

type Props = { eventId: string; places: Pin[] };

export function PlaceDialog({
  open,
  onOpenChange,
  ...props
}: Props & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-5 sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">
            Ort hinzufügen
          </DialogTitle>
          <DialogDescription>
            Such nach einem Ort oder tippe auf die Karte.
          </DialogDescription>
        </DialogHeader>
        <PlaceForm {...props} onSaved={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function PlaceForm({
  eventId,
  places,
  onSaved,
}: Props & { onSaved: () => void }) {
  const id = useId();
  const utils = nasApi.useUtils();
  const [text, setText] = useState("");
  const [searching, setSearching] = useState(false);
  const [found, setFound] = useState<FoundPlace[]>();
  const [point, setPoint] = useState<Point>();
  const [view, setView] = useState<Point>();
  const [name, setName] = useState("");
  const add = nasApi.place.add.useMutation({
    onSuccess: async () => {
      await utils.place.list.invalidate();
      onSaved();
    },
    onError: () => toast.error("Der Ort konnte nicht gespeichert werden."),
  });

  const pins = useMemo(
    () => [
      ...places,
      ...(point
        ? [
            {
              id: "new",
              title: "Neuer Ort",
              // Dark in both designs, since the symbol on it is white
              colors: ["oklch(0.22 0.025 165)"],
              ...point,
            },
          ]
        : []),
    ],
    [places, point],
  );

  const search = async () => {
    if (!text.trim() || searching) return;
    setSearching(true);
    try {
      setFound(await searchPlaces(text.trim()));
    } catch {
      toast.error("Die Suche hat nicht geklappt. Tippe auf die Karte.");
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="grid min-w-0 gap-4">
      <form
        role="search"
        className="flex gap-2"
        onSubmit={(submit) => {
          submit.preventDefault();
          void search();
        }}
      >
        {/* 16px text on phones stops iOS from zooming into the fields */}
        <Input
          type="search"
          value={text}
          onChange={({ target }) => setText(target.value)}
          maxLength={200}
          aria-label="Ort oder Adresse"
          placeholder="Ort oder Adresse"
          className="h-11 text-base sm:text-sm"
        />
        <Button
          type="submit"
          variant="outline"
          className="h-11 px-4"
          disabled={searching}
        >
          <SearchIcon /> Suchen
        </Button>
      </form>

      {found?.length === 0 && (
        <p className="text-muted-foreground">Nichts gefunden.</p>
      )}
      {!!found?.length && (
        <ul className="-my-2">
          {found.map((result) => (
            <li key={result.id}>
              <button
                type="button"
                className="hover:bg-muted focus-visible:outline-ring w-full rounded-lg px-3 py-2 text-left focus-visible:outline-2"
                onClick={() => {
                  const { lat, lng } = result;
                  setPoint({ lat, lng });
                  setView({ lat, lng });
                  setName(result.name);
                  setFound(undefined);
                }}
              >
                <span className="block font-medium">{result.name}</span>
                <span className="text-muted-foreground block">
                  {result.detail}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <PlaceMap
        pins={pins}
        view={view}
        onTap={setPoint}
        className="h-64 rounded-xl sm:h-80 [&_.leaflet-grab]:cursor-crosshair"
      />

      <form
        className="grid gap-4"
        onSubmit={(submit) => {
          submit.preventDefault();
          if (point && name.trim()) {
            add.mutate({ eventId, name: name.trim(), ...point });
          }
        }}
      >
        <div className="grid gap-2">
          <Label htmlFor={`${id}-name`}>Name des Ortes</Label>
          <Input
            id={`${id}-name`}
            value={name}
            onChange={({ target }) => setName(target.value)}
            required
            maxLength={80}
            autoComplete="off"
            className="h-11 text-base sm:text-sm"
          />
        </div>
        <Button
          type="submit"
          className="h-11"
          disabled={!point || !name.trim() || add.isPending}
        >
          Ort hinzufügen
        </Button>
      </form>
    </div>
  );
}
