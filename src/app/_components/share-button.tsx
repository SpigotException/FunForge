"use client";

import { CopyIcon, LinkIcon } from "lucide-react";
import { useRef, useState } from "react";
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
import { type EventItem } from "~/lib/types";
import { api } from "~/trpc/react";

/** Creates, copies and turns off the link to a public event. */
export function ShareButton({ event }: { event: EventItem }) {
  const utils = api.useUtils();
  const field = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const share = api.share.set.useMutation({
    onSuccess: (saved) => {
      utils.event.get.setData({ id: saved.id }, saved);
      void utils.event.photos.invalidate({ id: saved.id });
    },
    onError: () => toast.error("Das hat nicht geklappt."),
  });

  if (event.isPrivate || (!event.shareToken && !event.canEdit)) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(field.current?.value ?? "");
      toast.success("Link kopiert");
    } catch {
      field.current?.select();
      toast.error("Kopiere den markierten Link von Hand.");
    }
  };

  return (
    <>
      <Button
        variant="outline"
        className="mt-3 h-10 rounded-full px-4"
        onClick={() => setOpen(true)}
      >
        <LinkIcon /> Link teilen
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="p-5 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Link teilen</DialogTitle>
            <DialogDescription>
              Jeder mit dem Link sieht das Event und kann Bilder hochladen, auch
              ohne Konto. Löschen können dann nur noch Admins, auch wenn der
              Link später abgeschaltet wird.
            </DialogDescription>
          </DialogHeader>
          {event.shareToken ? (
            <>
              <div className="flex gap-2">
                <Input
                  ref={field}
                  readOnly
                  aria-label="Link zum Event"
                  value={`${window.location.origin}/s/${event.shareToken}`}
                  onFocus={({ currentTarget }) => currentTarget.select()}
                  className="h-11 min-w-0 text-base sm:text-sm"
                />
                <Button className="h-11 px-4" onClick={() => void copy()}>
                  <CopyIcon /> Kopieren
                </Button>
              </div>
              {event.canEdit && (
                <Button
                  variant="outline"
                  className="h-11"
                  disabled={share.isPending}
                  onClick={() =>
                    share.mutate({ eventId: event.id, isShared: false })
                  }
                >
                  Link abschalten
                </Button>
              )}
            </>
          ) : (
            <Button
              className="h-11"
              disabled={share.isPending}
              onClick={() =>
                share.mutate({ eventId: event.id, isShared: true })
              }
            >
              <LinkIcon /> Link erstellen
            </Button>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
