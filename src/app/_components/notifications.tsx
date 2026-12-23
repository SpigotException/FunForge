"use client";

import { BellIcon, ThumbsUpIcon, UserPlusIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Button } from "~/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { formatTime } from "~/lib/format";
import { type Notification } from "~/lib/types";
import { api } from "~/trpc/react";
import { PersonAvatar } from "./person-avatar";

/** Bell with the number of new notifications and the list behind it */
export function NotificationBell() {
  const utils = api.useUtils();
  const [open, setOpen] = useState(false);
  const list = api.notification.list.useQuery(undefined, {
    refetchInterval: 60_000,
  });
  const seen = api.notification.seen.useMutation({
    // While the list is open, the new entries stay highlighted
    onSuccess: (_, { until }) =>
      utils.notification.list.setData(undefined, (rows) =>
        rows?.map((row) =>
          row.createdAt <= until ? { ...row, isNew: false } : row,
        ),
      ),
  });
  const rows = list.data ?? [];
  const newCount = rows.filter((row) => row.isNew).length;

  return (
    <DropdownMenu
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        const newest = rows[0];
        if (!value && newest && newCount > 0) {
          seen.mutate({ until: newest.createdAt });
        }
      }}
    >
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="relative size-11"
          aria-label={
            newCount > 0
              ? `Benachrichtigungen, ${newCount} neu`
              : "Benachrichtigungen"
          }
        >
          <BellIcon className="size-5" />
          {newCount > 0 && (
            <span className="bg-primary text-primary-foreground absolute top-0.5 right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-bold">
              {newCount > 9 ? "9+" : newCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        collisionPadding={16}
        className="max-h-[min(32rem,var(--radix-dropdown-menu-content-available-height))] w-[min(24rem,calc(100vw-2rem))]"
      >
        <DropdownMenuLabel className="text-foreground py-2 text-sm font-medium">
          Benachrichtigungen
        </DropdownMenuLabel>
        {rows.length === 0 && (
          <p className="text-muted-foreground px-3 py-6 text-center text-sm">
            {list.isError
              ? "Die Benachrichtigungen konnten nicht geladen werden."
              : list.isPending
                ? "Wird geladen …"
                : "Noch keine Benachrichtigungen."}
          </p>
        )}
        {rows.map((row) => (
          <DropdownMenuItem key={row.id} asChild className="gap-3 py-2.5">
            <Link
              href={
                row.photoId
                  ? `/events/${row.eventId}?bild=${row.photoId}`
                  : `/events/${row.eventId}`
              }
              onClick={() => {
                void utils.event.photos.invalidate({ id: row.eventId });
                void utils.photo.details.invalidate();
              }}
            >
              <Entry row={row} />
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Entry({ row }: { row: Notification }) {
  return (
    <>
      {row.actor ? (
        <PersonAvatar person={row.actor} />
      ) : (
        <span className="bg-muted flex size-9 shrink-0 items-center justify-center rounded-full">
          {row.type === "like" ? (
            <ThumbsUpIcon className="size-4" />
          ) : (
            <UserPlusIcon className="size-4" />
          )}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="line-clamp-3 wrap-anywhere">{describe(row)}</span>
        <span className="text-muted-foreground block text-xs">
          {formatTime(row.createdAt)}
        </span>
      </span>
      {row.thumbUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={row.thumbUrl}
          alt=""
          className="size-11 shrink-0 rounded-md object-cover"
        />
      )}
      {row.isNew && (
        <span className="bg-primary size-2.5 shrink-0 rounded-full">
          <span className="sr-only">Neu</span>
        </span>
      )}
    </>
  );
}

function describe({
  type,
  actor,
  text,
  likes,
  eventTitle,
  isPrivate,
}: Notification) {
  const name = actor && <b className="font-semibold">{actor.name}</b>;
  if (type === "comment") {
    return (
      <>
        {name} hat dein Bild kommentiert: {text}
      </>
    );
  }
  if (type === "like") {
    return `Dein Bild in „${eventTitle}“ hat ${likes === 1 ? "einen Like" : `${likes} Likes`}.`;
  }
  const what =
    type === "photoTag"
      ? `auf einem Bild in „${eventTitle}“ markiert`
      : isPrivate
        ? `zum privaten Event „${eventTitle}“ hinzugefügt`
        : `im Event „${eventTitle}“ markiert`;
  return name ? (
    <>
      {name} hat dich {what}.
    </>
  ) : (
    `Du wurdest ${what}.`
  );
}
