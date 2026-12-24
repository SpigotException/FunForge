"use client";

import { useState } from "react";
import { toast } from "sonner";

import { compressImage } from "~/lib/compress-image";
import { formatBytes, formatPhotoCount } from "~/lib/format";
import { type Photo } from "~/lib/types";

class UploadError extends Error {
  constructor(readonly status: number) {
    super(`Upload failed with status ${status}`);
  }
}

async function send(url: string, file: File, onPage?: boolean) {
  const { full, thumb, width, height } = await compressImage(file);
  const form = new FormData();
  form.set("full", full);
  form.set("thumb", thumb);
  form.set("width", String(width));
  form.set("height", String(height));
  if (onPage !== undefined) form.set("onPage", String(onPage));
  const response = await fetch(url, {
    method: "POST",
    body: form,
  }).catch(() => {
    throw new UploadError(0);
  });
  if (!response.ok) throw new UploadError(response.status);
  return (await response.json()) as Photo;
}

export function usePhotoUpload({
  url,
  onPhoto,
  onDone,
}: {
  url: string;
  /** Called for every photo that has arrived */
  onPhoto: (photo: Photo) => void;
  onDone?: () => void;
}) {
  const [progress, setProgress] = useState<{ done: number; total: number }>();

  async function upload(files: File[], onPage?: boolean) {
    if (progress || files.length === 0) return;

    let before = 0;
    let after = 0;
    let saved = 0;
    const unreadable: string[] = [];
    let stoppedBy: UploadError | undefined;

    // One at a time, since several decoded photos at once can crash a phone
    for (const [index, file] of files.entries()) {
      setProgress({ done: index, total: files.length });
      try {
        const photo = await send(url, file, onPage);
        before += file.size;
        after += photo.size;
        saved++;
        onPhoto(photo);
      } catch (error) {
        if (error instanceof UploadError) {
          stoppedBy = error;
          break;
        }
        unreadable.push(file.name);
      }
    }

    setProgress(undefined);
    onDone?.();

    if (saved > 0) {
      toast.success(`${formatPhotoCount(saved)} hinzugefügt`, {
        description:
          after < before
            ? `Auf dem Gerät von ${formatBytes(before)} auf ${formatBytes(after)} verkleinert`
            : undefined,
      });
    }
    if (stoppedBy) {
      const missing = files.length - saved - unreadable.length;
      toast.error(`${formatPhotoCount(missing)} nicht hochgeladen`, {
        description:
          stoppedBy.status === 507
            ? "Der Speicher ist voll."
            : stoppedBy.status === 401
              ? "Du bist abgemeldet. Lade die Seite neu."
              : stoppedBy.status === 404
                ? "Das Event ist nicht mehr da oder der Link wurde abgeschaltet."
                : "Prüfe deine Verbindung und versuch es erneut.",
      });
    }
    if (unreadable.length > 0) {
      toast.error(`${formatPhotoCount(unreadable.length)} nicht hinzugefügt`, {
        description: `Dieser Browser kann das Format nicht lesen: ${unreadable.slice(0, 3).join(", ")}${unreadable.length > 3 ? " …" : ""}`,
      });
    }
  }

  return { progress, upload };
}
