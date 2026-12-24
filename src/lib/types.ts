import { z } from "zod";

export const eventInput = z.object({
  title: z.string().trim().min(1).max(80),
  /** Calendar day as YYYY-MM-DD */
  date: z.string().date(),
  location: z.string().trim().max(80),
  description: z.string().trim().max(500),
  /** Only for its creator and the people and groups added to it */
  isPrivate: z.boolean(),
});

/** What other users may see of an account, so never the email address */
export type Person = {
  id: string;
  name: string;
  /** Tells people with the same name apart. It never changes, see personCode. */
  code: string;
  avatarUrl: string | null;
};

/** A person marked on an event or a photo */
export type Tag = Person & { isMe: boolean; canRemove: boolean };

export const groupInput = z.object({
  /** Left out for a new group */
  id: z.string().max(100).optional(),
  name: z.string().trim().min(1).max(80),
  memberIds: z.array(z.string().max(100)).max(200),
});

export type GroupInput = z.infer<typeof groupInput>;

export type Group = {
  id: string;
  name: string;
  /** Only the creator */
  canEdit: boolean;
  members: Person[];
};

export const commentText = z.string().trim().min(1).max(500);

/** Likes and comments of a photo, loaded when it is opened */
export type PhotoDetails = {
  likes: number;
  dislikes: number;
  /** The user's own reaction, 0 for none */
  mine: number;
  eventId: string;
  people: Tag[];
  comments: {
    id: string;
    text: string;
    createdAt: Date;
    author: Person;
    canDelete: boolean;
  }[];
};

export type Notification = {
  id: string;
  type: "comment" | "like" | "photoTag" | "eventTag";
  createdAt: Date;
  isNew: boolean;
  /** Empty for likes and when the account is deleted */
  actor: Person | null;
  /** The comment */
  text: string | null;
  /** Number of likes by others */
  likes: number;
  eventId: string;
  eventTitle: string;
  isPrivate: boolean;
  photoId: string | null;
  thumbUrl: string | null;
};

export type EventInput = z.infer<typeof eventInput>;

export type EventItem = EventInput & {
  id: string;
  /** The creator and admins */
  canEdit: boolean;
  /** The same people, but only admins once the event had a link */
  canDelete: boolean;
  /** Only admins may make an event private that had a link */
  mustStayPublic: boolean;
  /** Last part of the link for people without an account, if there is one */
  shareToken: string | null;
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
  /**
   * The uploader, the event's creator and admins may delete the photo, but
   * only admins once the event had a link.
   */
  canDelete: boolean;
};

/** What people without an account see through a link */
export type SharedEvent = Omit<EventInput, "isPrivate"> & { photos: Photo[] };

export type EventSummary = EventInput & {
  id: string;
  photoCount: number;
  covers: { id: string; thumbUrl: string }[];
};
