import { CalendarIcon, UserIcon } from "lucide-react";

import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { formatPhotoCount } from "~/lib/format";

/** Asks where the picked images should appear, which also starts the upload. */
export function UploadDialog({
  count,
  isPrivate,
  onChoose,
  onCancel,
}: {
  /** Number of picked images, 0 keeps the dialog closed */
  count: number;
  isPrivate: boolean;
  onChoose: (onPage: boolean) => void;
  onCancel: () => void;
}) {
  return (
    <Dialog open={count > 0} onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="p-5 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">
            {formatPhotoCount(count)} hochladen
          </DialogTitle>
          <DialogDescription>
            {count === 1 ? "Wo soll es" : "Wo sollen sie"} zu sehen sein?
            {isPrivate &&
              " Das Event ist privat, auch auf deiner Seite sehen das nur Leute aus dem Event."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <Button className="h-12" onClick={() => onChoose(false)}>
            <CalendarIcon /> Nur im Event
          </Button>
          <Button
            variant="outline"
            className="h-12"
            onClick={() => onChoose(true)}
          >
            <UserIcon /> Im Event und auf meiner Seite
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
