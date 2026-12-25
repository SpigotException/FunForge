"use client";

import {
  ArrowLeftIcon,
  EllipsisIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "~/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { formatPhotoCount } from "~/lib/format";
import { api } from "~/trpc/react";
import { HAS_ACCOUNTS } from "~/variant/features";
import { EventSlot } from "~/variant/slots";
import { ConfirmDelete } from "./confirm-delete";
import { EventDialog } from "./event-dialog";
import { EventLayout, EventSkeleton } from "./event-layout";
import { EventPeople } from "./event-people";
import { NotificationBell } from "./notifications";
import { SearchButton } from "./search";
import { ShareButton } from "./share-button";
import { UploadDialog } from "./upload-dialog";
import { usePhotoUpload } from "./use-photo-upload";

export function EventView({ id }: { id: string }) {
  const router = useRouter();
  const utils = api.useUtils();
  const [editing, setEditing] = useState(false);
  const [deletingEvent, setDeletingEvent] = useState(false);
  const [picked, setPicked] = useState<File[]>([]);
  const { progress, upload } = usePhotoUpload({
    url: `/api/events/${id}/photos`,
    onPhoto: (photo) =>
      utils.event.photos.setData({ id }, (list) => [photo, ...(list ?? [])]),
    onDone: () => {
      void utils.event.list.invalidate();
      void utils.people.profile.invalidate();
    },
  });

  const event = api.event.get.useQuery({ id });
  const photosQuery = api.event.photos.useQuery({ id });
  const photos = photosQuery.data ?? [];

  const deleteEvent = api.event.delete.useMutation({
    onSuccess: () => {
      void utils.event.list.invalidate();
      router.replace("/");
    },
    onError: () => toast.error("Das Event konnte nicht gelöscht werden."),
  });

  if (event.isPending || photosQuery.isPending) {
    return <EventSkeleton />;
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

  return (
    <>
      <EventLayout
        event={event.data}
        photos={photos}
        progress={progress}
        onPick={(files) => {
          // Without accounts there is no own page to choose
          if (HAS_ACCOUNTS) setPicked(files);
          else void upload(files, false);
        }}
        onDeleted={(photoId) =>
          utils.event.photos.setData({ id }, (list) =>
            list?.filter((photo) => photo.id !== photoId),
          )
        }
        header={
          <>
            <Button asChild variant="ghost" className="h-11 px-3 sm:-ml-3">
              <Link href="/">
                <ArrowLeftIcon /> Events
              </Link>
            </Button>
            <div className="flex items-center gap-1">
              <SearchButton />
              {HAS_ACCOUNTS && <NotificationBell />}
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
                    {event.data.canDelete && (
                      <DropdownMenuItem
                        className="h-10"
                        variant="destructive"
                        onSelect={() => setDeletingEvent(true)}
                      >
                        <Trash2Icon /> Event löschen
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </>
        }
      >
        {HAS_ACCOUNTS && (
          <>
            <EventPeople event={event.data} />
            <ShareButton event={event.data} />
          </>
        )}
        <EventSlot event={event.data} />
      </EventLayout>

      <UploadDialog
        count={picked.length}
        isPrivate={event.data.isPrivate}
        onCancel={() => setPicked([])}
        onChoose={(onPage) => {
          setPicked([]);
          void upload(picked, onPage);
        }}
      />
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
    </>
  );
}
