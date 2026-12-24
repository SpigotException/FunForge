"use client";

import {
  ChevronLeftIcon,
  ChevronRightIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { Button } from "~/components/ui/button";
import { type Photo } from "~/lib/types";
import { PhotoSocial } from "./photo-social";

type Props = {
  photos: Photo[];
  currentId: string;
  title: string;
  onChange: (id: string) => void;
  onClose: () => void;
  /** Leaves out comments and likes, which need an account */
  isGuest?: boolean;
  /** Left out when the user may not delete the current photo */
  onDelete?: () => void;
};

export function Lightbox(props: Props) {
  return (
    <DialogPrimitive.Root
      open
      onOpenChange={(open) => !open && props.onClose()}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-50 flex flex-col bg-black text-white outline-none lg:flex-row"
        >
          <Viewer {...props} />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

const controlClass =
  "size-11 rounded-full bg-black/50 text-white hover:bg-white/20 hover:text-white dark:hover:bg-white/20";

function Viewer({
  photos,
  currentId,
  title,
  onChange,
  onClose,
  onDelete,
  isGuest,
}: Props) {
  const track = useRef<HTMLDivElement>(null);
  const [showComments, setShowComments] = useState(false);
  const index = Math.max(
    0,
    photos.findIndex((photo) => photo.id === currentId),
  );
  const indexRef = useRef(index);
  useLayoutEffect(() => {
    indexRef.current = index;
  }, [index]);

  // Swiping is plain scrolling, so the position has to be restored whenever
  // the slides change: on opening, on rotation and after a delete.
  useLayoutEffect(() => {
    const element = track.current;
    if (!element) return;
    const align = () =>
      element.scrollTo({
        left: indexRef.current * element.clientWidth,
        behavior: "instant",
      });
    align();
    const observer = new ResizeObserver(align);
    observer.observe(element);
    return () => observer.disconnect();
  }, [photos.length]);

  const go = (step: number) => {
    const element = track.current;
    const target = indexRef.current + step;
    const photo = photos[target];
    if (!element || !photo) return;
    // Set right away so that quick key presses do not wait for the scroll event
    indexRef.current = target;
    onChange(photo.id);
    element.scrollTo({
      left: target * element.clientWidth,
      behavior: "instant",
    });
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      // The arrows move the cursor while somebody writes a comment
      if (event.target instanceof HTMLInputElement) return;
      event.preventDefault();
      go(event.key === "ArrowLeft" ? -1 : 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <>
      <DialogPrimitive.Title className="sr-only">
        Bilder von {title}
      </DialogPrimitive.Title>

      <div className="relative min-h-0 min-w-0 flex-1">
        <div
          ref={track}
          className="flex h-full snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overscroll-contain [&::-webkit-scrollbar]:hidden"
          onScroll={({ currentTarget }) => {
            const next = Math.round(
              currentTarget.scrollLeft / currentTarget.clientWidth,
            );
            const photo = photos[next];
            if (photo && next !== indexRef.current) {
              indexRef.current = next;
              onChange(photo.id);
            }
          }}
        >
          {photos.map((photo, position) => (
            <div
              key={photo.id}
              className="flex h-full w-full shrink-0 snap-center snap-always items-center justify-center"
            >
              {Math.abs(position - index) <= 1 && (
                <Slide
                  photo={photo}
                  alt={`Bild ${position + 1} von ${photos.length}`}
                />
              )}
            </div>
          ))}
        </div>

        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between px-3 pt-[max(0.75rem,env(safe-area-inset-top))] *:pointer-events-auto">
          <Button
            variant="ghost"
            className={controlClass}
            onClick={onClose}
            aria-label="Schließen"
          >
            <XIcon className="size-5" />
          </Button>
          <span
            aria-live="polite"
            className="rounded-full bg-black/50 px-3 py-1 text-sm tabular-nums"
          >
            {index + 1} / {photos.length}
          </span>
          {onDelete ? (
            <Button
              variant="ghost"
              className={controlClass}
              onClick={onDelete}
              aria-label="Bild löschen"
            >
              <Trash2Icon className="size-5" />
            </Button>
          ) : (
            <span className="size-11" />
          )}
        </div>

        {index > 0 && (
          <Button
            variant="ghost"
            className={`${controlClass} absolute top-1/2 left-3 hidden -translate-y-1/2 active:not-aria-[haspopup]:-translate-y-1/2 sm:inline-flex`}
            onClick={() => go(-1)}
            aria-label="Vorheriges Bild"
          >
            <ChevronLeftIcon className="size-6" />
          </Button>
        )}
        {index < photos.length - 1 && (
          <Button
            variant="ghost"
            className={`${controlClass} absolute top-1/2 right-3 hidden -translate-y-1/2 active:not-aria-[haspopup]:-translate-y-1/2 sm:inline-flex`}
            onClick={() => go(1)}
            aria-label="Nächstes Bild"
          >
            <ChevronRightIcon className="size-6" />
          </Button>
        )}
      </div>

      {!isGuest && (
        <PhotoSocial
          key={currentId}
          photoId={currentId}
          open={showComments}
          onToggle={() => setShowComments((value) => !value)}
        />
      )}
    </>
  );
}

function Slide({ photo, alt }: { photo: Photo; alt: string }) {
  return (
    // The browser loads the image straight from R2, already compressed
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={photo.url}
      alt={alt}
      width={photo.width}
      height={photo.height}
      draggable={false}
      className="h-auto max-h-full w-auto max-w-full object-contain"
    />
  );
}
