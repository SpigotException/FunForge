"use client";

import {
  ArrowLeftIcon,
  CalendarIcon,
  EllipsisIcon,
  ImagePlusIcon,
  MapPinIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "~/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { Skeleton } from "~/components/ui/skeleton";
import { formatDay, formatPhotoCount } from "~/lib/format";
import { cn } from "~/lib/utils";
import { api } from "~/trpc/react";
import { ConfirmDelete } from "./confirm-delete";
import { EventDialog } from "./event-dialog";
import { Lightbox } from "./lightbox";
import { usePhotoUpload } from "./use-photo-upload";

const PHOTO_PARAM = "bild";

export function EventView({ id }: { id: string }) {
  const router = useRouter();
  const utils = api.useUtils();
  const fileInput = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState(false);
  const [deletingEvent, setDeletingEvent] = useState(false);
  const [deletingPhoto, setDeletingPhoto] = useState(false);
  const [dragging, setDragging] = useState(false);
  const { progress, upload } = usePhotoUpload(id);

  const event = api.event.get.useQuery({ id });
  const photosQuery = api.event.photos.useQuery({ id });
  const photos = photosQuery.data ?? [];

  // The open image lives in the URL so that the phone's back button closes it
  const openedHere = useRef(false);
  const currentId = useSearchParams().get(PHOTO_PARAM);
  const current = photos.find((photo) => photo.id === currentId);
  const openPhoto = (photoId: string) => {
    openedHere.current = true;
    window.history.pushState(null, "", `?${PHOTO_PARAM}=${photoId}`);
  };
  const showPhoto = (photoId: string) =>
    window.history.replaceState(null, "", `?${PHOTO_PARAM}=${photoId}`);
  const closePhoto = () => {
    if (openedHere.current) {
      openedHere.current = false;
      window.history.back();
    } else {
      window.history.replaceState(null, "", window.location.pathname);
    }
  };

  const deletePhoto = api.event.deletePhoto.useMutation({
    onSuccess: (_, deleted) => {
      const position = photos.findIndex((photo) => photo.id === deleted.id);
      const neighbour = photos[position + 1] ?? photos[position - 1];
      if (neighbour) showPhoto(neighbour.id);
      else closePhoto();
      utils.event.photos.setData({ id }, (list) =>
        list?.filter((photo) => photo.id !== deleted.id),
      );
      void utils.event.list.invalidate();
    },
    onError: () => toast.error("Das Bild konnte nicht gelöscht werden."),
  });

  const deleteEvent = api.event.delete.useMutation({
    onSuccess: () => {
      void utils.event.list.invalidate();
      router.replace("/");
    },
    onError: () => toast.error("Das Event konnte nicht gelöscht werden."),
  });

  if (event.isPending || photosQuery.isPending) {
    return (
      <div className="mx-auto max-w-4xl px-4 pt-20">
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="mt-4 h-5 w-1/2" />
      </div>
    );
  }

  if (event.isError || photosQuery.isError) {
    return (
      <main className="mx-auto flex max-w-4xl flex-col items-start gap-4 px-4 pt-20">
        <p className="text-muted-foreground max-w-prose">
          Das Event konnte nicht geladen werden. Lade die Seite neu oder versuch
          es später noch einmal.
        </p>
        <Button asChild className="h-11 px-5">
          <Link href="/">Zu den Events</Link>
        </Button>
      </main>
    );
  }

  if (!event.data) {
    return (
      <main className="mx-auto flex max-w-4xl flex-col items-start gap-4 px-4 pt-20">
        <h1 className="font-heading text-3xl font-extrabold">
          Event nicht gefunden
        </h1>
        <p className="text-muted-foreground max-w-prose">
          Vielleicht wurde es gelöscht.
        </p>
        <Button asChild className="h-11 px-5">
          <Link href="/">Zu den Events</Link>
        </Button>
      </main>
    );
  }

  const pickFiles = () => fileInput.current?.click();

  return (
    <div
      className="min-h-dvh"
      onDragOver={(drag) => {
        if (!drag.dataTransfer.types.includes("Files")) return;
        drag.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(drag) => {
        if (!drag.currentTarget.contains(drag.relatedTarget as Node | null)) {
          setDragging(false);
        }
      }}
      onDrop={(drop) => {
        drop.preventDefault();
        setDragging(false);
        void upload(Array.from(drop.dataTransfer.files));
      }}
    >
      <div className="mx-auto max-w-4xl pb-32 sm:px-6 sm:pb-16">
        <header className="flex h-16 items-center justify-between px-2 sm:h-20 sm:px-0">
          <Button asChild variant="ghost" className="h-11 px-3 sm:-ml-3">
            <Link href="/">
              <ArrowLeftIcon /> Events
            </Link>
          </Button>
          {event.data.canEdit && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="size-11"
                  aria-label="Event verwalten"
                >
                  <EllipsisIcon className="size-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem
                  className="h-10"
                  onSelect={() => setEditing(true)}
                >
                  <PencilIcon /> Bearbeiten
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="h-10"
                  variant="destructive"
                  onSelect={() => setDeletingEvent(true)}
                >
                  <Trash2Icon /> Event löschen
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </header>

        <main>
          <div className="flex items-end justify-between gap-6 px-4 pt-2 pb-6 sm:px-0 sm:pb-8">
            <div className="min-w-0">
              <h1 className="font-heading text-4xl font-extrabold tracking-tight text-balance wrap-anywhere sm:text-5xl">
                {event.data.title}
              </h1>
              <div className="text-muted-foreground mt-3 flex flex-wrap gap-x-4 gap-y-1">
                <span className="flex items-center gap-1.5">
                  <CalendarIcon className="size-4" />
                  {formatDay(event.data.date)}
                </span>
                {event.data.location && (
                  <span className="flex items-center gap-1.5">
                    <MapPinIcon className="size-4 shrink-0" />
                    {event.data.location}
                  </span>
                )}
              </div>
              {event.data.description && (
                <p className="mt-4 max-w-prose wrap-anywhere whitespace-pre-line">
                  {event.data.description}
                </p>
              )}
            </div>
            <Button
              className="hidden h-11 px-5 sm:inline-flex"
              onClick={pickFiles}
              disabled={!!progress}
            >
              <ImagePlusIcon /> <UploadLabel progress={progress} />
            </Button>
          </div>

          {photos.length === 0 ? (
            <button
              type="button"
              onClick={pickFiles}
              disabled={!!progress}
              className="border-input text-muted-foreground hover:bg-muted focus-visible:outline-ring mx-4 flex aspect-4/3 w-[calc(100%-2rem)] flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed focus-visible:outline-2 sm:mx-0 sm:aspect-5/2 sm:w-full"
            >
              <ImagePlusIcon className="size-8" />
              <span className="text-foreground font-medium">
                <UploadLabel progress={progress} />
              </span>
              <span className="hidden text-sm sm:block">
                Oder Dateien hierher ziehen
              </span>
            </button>
          ) : (
            <>
              <p className="text-muted-foreground px-4 pb-3 text-sm sm:px-0">
                {formatPhotoCount(photos.length)}
              </p>
              <ul className="grid grid-cols-3 gap-0.5 sm:gap-1">
                {photos.map((photo, index) => (
                  <li key={photo.id}>
                    <button
                      type="button"
                      onClick={() => openPhoto(photo.id)}
                      aria-label={`Bild ${index + 1} groß ansehen`}
                      className="bg-muted focus-visible:outline-ring block aspect-square w-full focus-visible:outline-3 focus-visible:-outline-offset-3"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photo.thumbUrl}
                        loading="lazy"
                        alt=""
                        className="size-full object-cover transition-opacity hover:opacity-85"
                      />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </main>
      </div>

      {photos.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-10 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:hidden">
          <Button
            className="h-13 w-full rounded-2xl text-base shadow-lg disabled:opacity-100"
            onClick={pickFiles}
            disabled={!!progress}
          >
            <ImagePlusIcon className="size-5" />{" "}
            <UploadLabel progress={progress} />
          </Button>
        </div>
      )}

      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        multiple
        hidden
        aria-label="Bilder auswählen"
        onChange={({ currentTarget }) => {
          const files = Array.from(currentTarget.files ?? []);
          // Lets the same file be picked again
          currentTarget.value = "";
          void upload(files);
        }}
      />

      <div
        className={cn(
          "bg-primary/90 text-primary-foreground font-heading pointer-events-none fixed inset-0 z-40 items-center justify-center text-3xl font-extrabold",
          dragging ? "flex" : "hidden",
        )}
      >
        Bilder hier ablegen
      </div>

      {current && (
        <Lightbox
          photos={photos}
          currentId={current.id}
          eventTitle={event.data.title}
          onChange={showPhoto}
          onClose={closePhoto}
          onDelete={
            current.canDelete ? () => setDeletingPhoto(true) : undefined
          }
        />
      )}

      <EventDialog
        open={editing}
        onOpenChange={setEditing}
        event={event.data}
      />
      <ConfirmDelete
        open={deletingEvent}
        onOpenChange={setDeletingEvent}
        title="Event löschen?"
        description={
          photos.length > 0
            ? `„${event.data.title}“ und ${formatPhotoCount(photos.length)} werden endgültig gelöscht.`
            : `„${event.data.title}“ wird endgültig gelöscht.`
        }
        action="Event löschen"
        onConfirm={() => deleteEvent.mutate({ id })}
      />
      <ConfirmDelete
        open={deletingPhoto && !!current}
        onOpenChange={setDeletingPhoto}
        title="Bild löschen?"
        description="Das Bild wird endgültig aus diesem Event gelöscht."
        action="Bild löschen"
        onConfirm={() => current && deletePhoto.mutate({ id: current.id })}
      />
    </div>
  );
}

function UploadLabel({
  progress,
}: {
  progress?: { done: number; total: number };
}) {
  return progress
    ? `Bild ${progress.done + 1} von ${progress.total} …`
    : "Bilder hinzufügen";
}
