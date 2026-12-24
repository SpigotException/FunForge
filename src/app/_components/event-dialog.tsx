"use client";

import { useId } from "react";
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
import { Switch } from "~/components/ui/switch";
import { Textarea } from "~/components/ui/textarea";
import { today } from "~/lib/format";
import { type EventItem } from "~/lib/types";
import { api } from "~/trpc/react";
import { HAS_ACCOUNTS } from "~/variant/features";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Edits this event. Creates a new one when left out. */
  event?: EventItem;
  onSaved?: (event: EventItem) => void;
};

export function EventDialog({ open, onOpenChange, event, onSaved }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-5 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">
            {event ? "Event bearbeiten" : "Neues Event"}
          </DialogTitle>
          <DialogDescription>
            {event
              ? "Die Bilder bleiben erhalten."
              : "Bilder kannst du gleich danach hinzufügen."}
          </DialogDescription>
        </DialogHeader>
        <EventForm
          event={event}
          onSaved={(saved) => {
            onOpenChange(false);
            onSaved?.(saved);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function EventForm({
  event,
  onSaved,
}: {
  event?: EventItem;
  onSaved: (event: EventItem) => void;
}) {
  const id = useId();
  const utils = api.useUtils();
  const options = {
    onSuccess: (saved: EventItem) => {
      utils.event.get.setData({ id: saved.id }, saved);
      void utils.event.list.invalidate();
      onSaved(saved);
    },
    onError: () => {
      toast.error("Das Event konnte nicht gespeichert werden.");
    },
  };
  const create = api.event.create.useMutation(options);
  const update = api.event.update.useMutation(options);

  return (
    <form
      className="grid gap-4"
      onSubmit={(submit) => {
        submit.preventDefault();
        const data = new FormData(submit.currentTarget);
        const text = (name: string) => (data.get(name) as string).trim();
        const title = text("title");
        if (!title) {
          submit.currentTarget.querySelector("input")?.focus();
          return;
        }
        const input = {
          title,
          date: text("date"),
          location: text("location"),
          description: text("description"),
          // A disabled switch is not part of the form data
          isPrivate:
            HAS_ACCOUNTS && !event?.mustStayPublic && !data.has("public"),
        };
        if (event) update.mutate({ ...input, id: event.id });
        else create.mutate(input);
      }}
    >
      {/* 16px text on phones stops iOS from zooming into the fields */}
      <div className="grid gap-2">
        <Label htmlFor={`${id}-title`}>Name</Label>
        <Input
          id={`${id}-title`}
          name="title"
          required
          maxLength={80}
          autoComplete="off"
          defaultValue={event?.title}
          placeholder="z. B. Sommerfest"
          className="h-11 text-base sm:text-sm"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor={`${id}-date`}>Datum</Label>
          <Input
            id={`${id}-date`}
            name="date"
            type="date"
            required
            defaultValue={event?.date ?? today()}
            className="h-11 min-w-0 appearance-none text-base sm:text-sm"
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`${id}-location`}>Ort (optional)</Label>
          <Input
            id={`${id}-location`}
            name="location"
            maxLength={80}
            autoComplete="off"
            defaultValue={event?.location}
            className="h-11 text-base sm:text-sm"
          />
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor={`${id}-description`}>Beschreibung (optional)</Label>
        <Textarea
          id={`${id}-description`}
          name="description"
          rows={3}
          maxLength={500}
          defaultValue={event?.description}
          className="text-base sm:text-sm"
        />
      </div>
      {HAS_ACCOUNTS && (
        <div className="flex items-center justify-between gap-4">
          <div className="grid gap-1">
            <Label htmlFor={`${id}-public`}>Öffentliches Event</Label>
            <p
              id={`${id}-public-hint`}
              className="text-muted-foreground text-sm"
            >
              {event?.mustStayPublic
                ? "Es hatte einen Link zum Teilen, deshalb können es nur Admins privat machen."
                : "Alle mit Konto sehen es, und du kannst einen Link teilen. Sonst nur du und die Leute und Gruppen, die du hinzufügst."}
              {event &&
                !event.isPrivate &&
                !event.mustStayPublic &&
                " Stellst du es auf privat, bleiben nur Leute drin, die der Ersteller markiert hat."}
            </p>
          </div>
          <Switch
            id={`${id}-public`}
            name="public"
            aria-describedby={`${id}-public-hint`}
            defaultChecked={event ? !event.isPrivate : false}
            disabled={event?.mustStayPublic}
          />
        </div>
      )}

      <Button
        type="submit"
        disabled={create.isPending || update.isPending}
        className="h-11"
      >
        {event ? "Änderungen speichern" : "Event erstellen"}
      </Button>
    </form>
  );
}
