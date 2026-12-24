"use client";

import {
  CalendarIcon,
  ImagePlusIcon,
  LockIcon,
  MapPinIcon,
} from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import { formatDay, formatPhotoCount } from "~/lib/format";
import { type EventInput, type Photo } from "~/lib/types";
import { cn } from "~/lib/utils";
import { PhotoGrid } from "./photo-grid";

export const EventSkeleton = () => (
  <div className="mx-auto max-w-4xl px-4 pt-20">
    <Skeleton className="h-12 w-2/3" />
    <Skeleton className="mt-4 h-5 w-1/2" />
  </div>
);

/** An event with its photos and every way to pick new ones */
export function EventLayout({
  event,
  photos,
  progress,
  onPick,
  onDeleted,
  isGuest,
  header,
  children,
}: {
  event: Omit<EventInput, "isPrivate"> & { isPrivate?: boolean };
  photos: Photo[];
  progress?: { done: number; total: number };
  onPick: (files: File[]) => void;
  onDeleted?: (photoId: string) => void;
  /** Without an account there are no comments and likes */
  isGuest?: boolean;
  header: React.ReactNode;
  /** Below the description */
  children?: React.ReactNode;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const pickFiles = () => fileInput.current?.click();
  const pick = (files: File[]) => {
    if (!progress && files.length > 0) onPick(files);
  };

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
        pick(Array.from(drop.dataTransfer.files));
      }}
    >
      <div className="mx-auto max-w-4xl pb-32 sm:px-6 sm:pb-16">
        <header className="flex h-16 items-center justify-between px-2 sm:h-20 sm:px-0">
          {header}
        </header>

        <main>
          <div className="flex items-end justify-between gap-6 px-4 pt-2 pb-6 sm:px-0 sm:pb-8">
            <div className="min-w-0">
              <h1 className="font-heading text-4xl font-extrabold tracking-tight text-balance wrap-anywhere sm:text-5xl">
                {event.title}
              </h1>
              <div className="text-muted-foreground mt-3 flex flex-wrap gap-x-4 gap-y-1">
                {event.isPrivate && (
                  <span className="text-foreground flex items-center gap-1.5 font-medium">
                    <LockIcon className="size-4" /> Privat
                  </span>
                )}
                <span className="flex items-center gap-1.5">
                  <CalendarIcon className="size-4" />
                  {formatDay(event.date)}
                </span>
                {event.location && (
                  <span className="flex items-center gap-1.5">
                    <MapPinIcon className="size-4 shrink-0" />
                    {event.location}
                  </span>
                )}
              </div>
              {event.description && (
                <p className="mt-4 max-w-prose wrap-anywhere whitespace-pre-line">
                  {event.description}
                </p>
              )}
              {children}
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
              <PhotoGrid
                photos={photos}
                title={event.title}
                onDeleted={onDeleted}
                isGuest={isGuest}
              />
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
          pick(files);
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
