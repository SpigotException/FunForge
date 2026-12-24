import "server-only";

import { and, count, desc, eq, max, ne, sql } from "drizzle-orm";

import { type Notification } from "~/lib/types";
import { type CurrentUser } from "~/variant/auth";
import { db } from "./db";
import {
  comment,
  event,
  eventTag,
  photo,
  photoTag,
  reaction,
  user,
} from "./db/schema";
import { photoThumbUrl, visibleTo } from "./events";
import { personColumns, toPerson } from "./people";

const LIMIT = 30;

const place = {
  photoId: photo.id,
  eventId: event.id,
  eventTitle: event.title,
  isPrivate: event.isPrivate,
};

/**
 * What others did with the viewer's photos and where they marked the viewer.
 * It is read from the comments, likes and marks themselves, so nothing is left
 * behind when one of them is deleted or the viewer has to leave an event.
 */
export async function listNotifications(
  viewer: CurrentUser,
): Promise<Notification[]> {
  const byOthers = (
    column: typeof photoTag.taggedBy | typeof eventTag.taggedBy,
  ) => sql`${column} is distinct from ${viewer.id}`;

  const [[seen], comments, likes, photoTags, eventTags] = await Promise.all([
    db()
      .select({ at: user.notificationsSeenAt })
      .from(user)
      .where(eq(user.id, viewer.id)),
    db()
      .select({
        ...place,
        id: comment.id,
        text: comment.text,
        createdAt: comment.createdAt,
        actor: personColumns,
      })
      .from(comment)
      .innerJoin(photo, eq(comment.photoId, photo.id))
      .innerJoin(event, eq(photo.eventId, event.id))
      .innerJoin(user, eq(comment.userId, user.id))
      .where(
        and(
          eq(photo.uploadedBy, viewer.id),
          ne(comment.userId, viewer.id),
          visibleTo(viewer),
        ),
      )
      .orderBy(desc(comment.createdAt))
      .limit(LIMIT),
    // One entry per photo without names, as likes are only shown as a number
    db()
      .select({
        ...place,
        likes: count(),
        createdAt: max(reaction.createdAt),
      })
      .from(reaction)
      .innerJoin(photo, eq(reaction.photoId, photo.id))
      .innerJoin(event, eq(photo.eventId, event.id))
      .where(
        and(
          eq(photo.uploadedBy, viewer.id),
          ne(reaction.userId, viewer.id),
          eq(reaction.value, 1),
          visibleTo(viewer),
        ),
      )
      .groupBy(photo.id, event.id)
      .orderBy(desc(max(reaction.createdAt)))
      .limit(LIMIT),
    db()
      .select({
        ...place,
        createdAt: photoTag.createdAt,
        actor: personColumns,
      })
      .from(photoTag)
      .innerJoin(photo, eq(photoTag.photoId, photo.id))
      .innerJoin(event, eq(photo.eventId, event.id))
      .leftJoin(user, eq(photoTag.taggedBy, user.id))
      .where(
        and(
          eq(photoTag.userId, viewer.id),
          byOthers(photoTag.taggedBy),
          visibleTo(viewer),
        ),
      )
      .orderBy(desc(photoTag.createdAt))
      .limit(LIMIT),
    db()
      .select({
        eventId: event.id,
        eventTitle: event.title,
        isPrivate: event.isPrivate,
        createdAt: eventTag.createdAt,
        actor: personColumns,
      })
      .from(eventTag)
      .innerJoin(event, eq(eventTag.eventId, event.id))
      .leftJoin(user, eq(eventTag.taggedBy, user.id))
      .where(
        and(
          eq(eventTag.userId, viewer.id),
          byOthers(eventTag.taggedBy),
          visibleTo(viewer),
        ),
      )
      .orderBy(desc(eventTag.createdAt))
      .limit(LIMIT),
  ]);

  const none = { photoId: null, actor: null, text: null, likes: 0 };
  const rows = [
    ...comments.map((row) => ({
      ...none,
      ...row,
      type: "comment" as const,
      id: `comment-${row.id}`,
    })),
    ...likes.map((row) => ({
      ...none,
      ...row,
      type: "like" as const,
      id: `like-${row.photoId}`,
      createdAt: row.createdAt!,
    })),
    ...photoTags.map((row) => ({
      ...none,
      ...row,
      type: "photoTag" as const,
      id: `photo-tag-${row.photoId}`,
    })),
    ...eventTags.map((row) => ({
      ...none,
      ...row,
      type: "eventTag" as const,
      id: `event-tag-${row.eventId}`,
    })),
  ]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, LIMIT);

  return Promise.all(
    rows.map(async (row) => ({
      ...row,
      isNew: !!seen && row.createdAt > seen.at,
      actor: row.actor && (await toPerson(row.actor)),
      thumbUrl: row.photoId
        ? await photoThumbUrl(row.eventId, row.photoId)
        : null,
    })),
  );
}

/** Everything up to the newest entry that was shown counts as seen. */
export async function markNotificationsSeen(until: Date, viewer: CurrentUser) {
  const at = until.toISOString();
  await db()
    .update(user)
    .set({
      notificationsSeenAt: sql`greatest(${user.notificationsSeenAt}, least(${at}::timestamptz, now()))`,
    })
    .where(eq(user.id, viewer.id));
}
