"use client";

import Link from "next/link";

import { Button } from "~/components/ui/button";
import { api } from "~/trpc/react";
import { EventLayout, EventSkeleton } from "./event-layout";
import { usePhotoUpload } from "./use-photo-upload";

/** What people without an account see through a shared link */
export function SharedEventView({ token }: { token: string }) {
  const utils = api.useUtils();
  const event = api.share.get.useQuery({ token }, { retry: false });
  const { progress, upload } = usePhotoUpload({
    url: `/api/share/${token}/photos`,
    onPhoto: (photo) =>
      utils.share.get.setData(
        { token },
        (data) => data && { ...data, photos: [photo, ...data.photos] },
      ),
  });

  if (event.isPending) return <EventSkeleton />;
  if (event.isError) {
    const isGone = event.error.data?.code === "NOT_FOUND";
    return (
      <main className="mx-auto flex max-w-4xl flex-col items-start gap-4 px-4 pt-20">
        <h1 className="font-heading text-3xl font-extrabold">
          {isGone ? "Der Link funktioniert nicht" : "Das hat nicht geklappt"}
        </h1>
        <p className="text-muted-foreground max-w-prose">
          {isGone
            ? "Vielleicht wurde er abgeschaltet. Frag nach einem neuen Link."
            : "Lade die Seite neu oder versuch es später noch einmal."}
        </p>
        <Button asChild className="h-11 px-5">
          <Link href="/">Zu FunForge</Link>
        </Button>
      </main>
    );
  }

  return (
    <EventLayout
      event={event.data}
      photos={event.data.photos}
      progress={progress}
      onPick={(files) => void upload(files)}
      isGuest
      header={
        <Link href="/" className="font-heading px-2 text-xl font-extrabold">
          FunForge
        </Link>
      }
    />
  );
}
