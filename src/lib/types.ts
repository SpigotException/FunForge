import { z } from "zod";

export const MIN_PASSWORD_LENGTH = 8;

export const eventInput = z.object({
  title: z.string().trim().min(1).max(80),
  /** Calendar day as YYYY-MM-DD */
  date: z.string().date(),
  location: z.string().trim().max(80),
  description: z.string().trim().max(500),
});

export type EventInput = z.infer<typeof eventInput>;

export type EventItem = EventInput & {
  id: string;
  /** The creator and admins may edit and delete the event */
  canEdit: boolean;
};

export type Photo = {
  id: string;
  width: number;
  height: number;
  /** Bytes after compression, without the thumbnail */
  size: number;
  /** Signed links, valid for at least 12 hours */
  url: string;
  thumbUrl: string;
  /** The uploader, the event's creator and admins may delete the photo */
  canDelete: boolean;
};

export type EventSummary = EventInput & {
  id: string;
  photoCount: number;
  covers: { id: string; thumbUrl: string }[];
};
