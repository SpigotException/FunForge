"use client";

import { ArrowLeftIcon, CameraIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import { compressImage } from "~/lib/compress-image";
import { type Photo } from "~/lib/types";
import { type CurrentUser } from "~/variant/auth";
import { api } from "~/trpc/react";
import { EventCard } from "./event-card";
import { PersonAvatar } from "./person-avatar";
import { PhotoGrid } from "./photo-grid";
import { NotificationBell } from "./notifications";
import { SearchButton } from "./search";
import { UserMenu } from "./user-menu";

export function Profile({ id, user }: { id: string; user: CurrentUser }) {
  const utils = api.useUtils();
  const profile = api.people.profile.useQuery({ id });

  const onPhotoDeleted = (photoId: string) => {
    const others = (photos: Photo[]) =>
      photos.filter((photo) => photo.id !== photoId);
    utils.people.profile.setData(
      { id },
      (data) =>
        data && {
          ...data,
          photos: others(data.photos),
          taggedPhotos: others(data.taggedPhotos),
        },
    );
    void utils.event.photos.invalidate();
  };

  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 sm:px-6">
      <header className="flex h-16 items-center justify-between sm:h-20">
        <Button asChild variant="ghost" className="-ml-3 h-11 px-3">
          <Link href="/">
            <ArrowLeftIcon /> Events
          </Link>
        </Button>
        <div className="flex items-center gap-1">
          <SearchButton />
          <NotificationBell />
          <UserMenu user={user} />
        </div>
      </header>

      {profile.isPending && (
        <div className="flex items-center gap-5 pt-4">
          <Skeleton className="size-24 rounded-full" />
          <Skeleton className="h-10 w-1/2" />
        </div>
      )}
      {profile.isError && (
        <p className="text-muted-foreground pt-4">
          Die Seite konnte nicht geladen werden. Lade sie neu.
        </p>
      )}
      {profile.data === null && (
        <h1 className="font-heading pt-4 text-3xl font-extrabold">
          Nutzer nicht gefunden
        </h1>
      )}

      {profile.data && (
        <main>
          <div className="flex items-center gap-5 pt-2 sm:gap-8 sm:pt-4">
            <PersonAvatar
              person={profile.data.person}
              className="size-24 text-3xl sm:size-32 [&_[data-slot=avatar-fallback]]:text-3xl"
            />
            <div className="min-w-0">
              <h1 className="font-heading text-3xl font-extrabold tracking-tight wrap-anywhere sm:text-5xl">
                {profile.data.person.name}
              </h1>
              <p className="text-muted-foreground mt-1">
                {profile.data.isMe ? "Deine Kennung: " : "Kennung: "}
                {profile.data.person.code}
              </p>
              {profile.data.isMe && (
                <AvatarButtons hasAvatar={!!profile.data.person.avatarUrl} />
              )}
            </div>
          </div>

          <h2 className="font-heading mt-10 mb-4 text-2xl font-bold">Bilder</h2>
          {profile.data.photos.length > 0 ? (
            <div className="-mx-4 sm:mx-0">
              <PhotoGrid
                photos={profile.data.photos}
                title={profile.data.person.name}
                onDeleted={onPhotoDeleted}
              />
            </div>
          ) : (
            <p className="text-muted-foreground max-w-prose">
              {profile.data.isMe
                ? "Noch keine Bilder. Wähle beim Hochladen in einem Event „Im Event und auf meiner Seite“."
                : "Noch keine Bilder."}
            </p>
          )}

          {profile.data.taggedPhotos.length > 0 && (
            <>
              <h2 className="font-heading mt-10 mb-4 text-2xl font-bold">
                Markiert auf
              </h2>
              <div className="-mx-4 sm:mx-0">
                <PhotoGrid
                  photos={profile.data.taggedPhotos}
                  title={`Bilder mit ${profile.data.person.name}`}
                  param="markiert"
                  onDeleted={onPhotoDeleted}
                />
              </div>
            </>
          )}

          <h2 className="font-heading mt-10 mb-4 text-2xl font-bold">
            Dabei bei
          </h2>
          {profile.data.events.length > 0 ? (
            <ul className="grid gap-x-5 gap-y-8 sm:grid-cols-2">
              {profile.data.events.map((event) => (
                <li key={event.id}>
                  <EventCard event={event} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">
              Noch auf keinem Event markiert.
            </p>
          )}
        </main>
      )}
    </div>
  );
}

function AvatarButtons({ hasAvatar }: { hasAvatar: boolean }) {
  const router = useRouter();
  const utils = api.useUtils();
  const fileInput = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);

  const refresh = () => {
    void utils.invalidate();
    // The menu gets its picture from the server
    router.refresh();
  };
  const remove = api.people.removeAvatar.useMutation({
    onSuccess: refresh,
    onError: () => toast.error("Das Profilbild konnte nicht entfernt werden."),
  });

  const save = async (file: File) => {
    setSaving(true);
    try {
      const { thumb } = await compressImage(file).catch(() => {
        throw new Error("Dieser Browser kann das Bild nicht lesen.");
      });
      const form = new FormData();
      form.set("image", thumb);
      const response = await fetch("/api/avatar", {
        method: "POST",
        body: form,
      }).catch(() => undefined);
      if (!response?.ok) {
        throw new Error(
          response?.status === 507
            ? "Der Speicher ist voll."
            : "Das Profilbild wurde nicht gespeichert.",
        );
      }
      refresh();
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <Button
        variant="outline"
        className="h-10 px-4"
        disabled={saving}
        onClick={() => fileInput.current?.click()}
      >
        <CameraIcon /> {saving ? "Wird gespeichert …" : "Profilbild ändern"}
      </Button>
      {hasAvatar && (
        <Button
          variant="ghost"
          className="h-10 px-3"
          disabled={saving || remove.isPending}
          onClick={() => remove.mutate()}
        >
          <Trash2Icon /> Entfernen
        </Button>
      )}
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        hidden
        aria-label="Profilbild auswählen"
        onChange={({ currentTarget }) => {
          const file = currentTarget.files?.[0];
          currentTarget.value = "";
          if (file) void save(file);
        }}
      />
    </div>
  );
}
