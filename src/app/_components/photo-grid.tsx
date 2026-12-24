"use client";

import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { type Photo } from "~/lib/types";
import { api } from "~/trpc/react";
import { ConfirmDelete } from "./confirm-delete";
import { Lightbox } from "./lightbox";

/** Square previews that open the enlarged view */
export function PhotoGrid({
  photos,
  title,
  param = "bild",
  onDeleted,
  isGuest,
}: {
  photos: Photo[];
  title: string;
  /** Name in the URL, has to differ between two grids on one page */
  param?: string;
  onDeleted?: (id: string) => void;
  isGuest?: boolean;
}) {
  const utils = api.useUtils();
  const [deleting, setDeleting] = useState(false);

  // The open image lives in the URL so that the phone's back button closes it
  const openedHere = useRef(false);
  const currentId = useSearchParams().get(param);
  const current = photos.find((photo) => photo.id === currentId);
  const open = (id: string) => {
    openedHere.current = true;
    window.history.pushState(null, "", `?${param}=${id}`);
  };
  const show = (id: string) =>
    window.history.replaceState(null, "", `?${param}=${id}`);
  const close = () => {
    if (openedHere.current) {
      openedHere.current = false;
      window.history.back();
    } else {
      window.history.replaceState(null, "", window.location.pathname);
    }
  };

  const deletePhoto = api.event.deletePhoto.useMutation({
    onSuccess: (_, { id }) => {
      const position = photos.findIndex((photo) => photo.id === id);
      const neighbour = photos[position + 1] ?? photos[position - 1];
      if (neighbour) show(neighbour.id);
      else close();
      onDeleted?.(id);
      void utils.event.list.invalidate();
    },
    onError: () => toast.error("Das Bild konnte nicht gelöscht werden."),
  });

  return (
    <>
      <ul className="grid grid-cols-3 gap-0.5 sm:gap-1">
        {photos.map((photo, index) => (
          <li key={photo.id}>
            <button
              type="button"
              onClick={() => open(photo.id)}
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

      {current && (
        <Lightbox
          photos={photos}
          currentId={current.id}
          title={title}
          isGuest={isGuest}
          onChange={show}
          onClose={close}
          onDelete={current.canDelete ? () => setDeleting(true) : undefined}
        />
      )}
      <ConfirmDelete
        open={deleting && !!current}
        onOpenChange={setDeleting}
        title="Bild löschen?"
        description="Das Bild wird mit seinen Kommentaren endgültig gelöscht, auch aus dem Event."
        action="Bild löschen"
        onConfirm={() => current && deletePhoto.mutate({ id: current.id })}
      />
    </>
  );
}
