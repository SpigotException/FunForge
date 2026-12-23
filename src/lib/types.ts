import { z } from "zod";

export const eventInput = z.object({
  title: z.string().trim().min(1).max(80),
  /** Calendar day as YYYY-MM-DD */
  date: z.string().date(),
  location: z.string().trim().max(80),
  description: z.string().trim().max(500),
});

export type EventInput = z.infer<typeof eventInput>;
export type EventItem = EventInput & { id: string; createdAt: number };

export type Photo = {
  id: string;
  eventId: string;
  width: number;
  height: number;
  /** Bytes after compression, without the thumbnail */
  size: number;
  /** Signed links, valid for at least 12 hours */
  url: string;
  thumbUrl: string;
};

export type EventSummary = EventItem & { photoCount: number; covers: Photo[] };
