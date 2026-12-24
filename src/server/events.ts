import "server-only";

import { randomBytes } from "node:crypto";

import { and, count, desc, eq, inArray, or, type SQL, sql } from "drizzle-orm";

import {
  type EventInput,
  type EventItem,
  type EventSummary,
  type Photo,
} from "~/lib/types";
import { type CurrentUser } from "./auth";
import { db } from "./db";
import {
  event,
  eventGroup,
  eventTag,
  groupMember,
  photo,
  user as userTable,
} from "./db/schema";
import { dropLostPhotoTags } from "./people";
import { deleteObjects, putObject, signedUrl } from "./r2";

/** R2 is free up to 10 GB */
export const STORAGE_LIMIT = 9_900_000_000;
const COVER_COUNT = 3;

export class StorageFullError extends Error {}
export class NotFoundError extends Error {}
export class ForbiddenError extends Error {}

export const newId = () => randomBytes(12).toString("hex");
const photoKey = (eventId: string, id: string) => `photos/${eventId}/${id}`;
const thumbKey = (eventId: string, id: string) => `thumbs/${eventId}/${id}`;

export const canEdit = (row: typeof event.$inferSelect, user: CurrentUser) =>
  user.isAdmin || row.createdBy === user.id;

/** Once a public event had a link, only admins may delete it or its photos. */
const isAdminOnly = (row: typeof event.$inferSelect) =>
  !!row.shareToken && !row.isPrivate;

const canDeleteEvent = (row: typeof event.$inferSelect, user: CurrentUser) =>
  isAdminOnly(row) ? user.isAdmin : canEdit(row, user);

export const photoThumbUrl = (eventId: string, id: string) =>
  signedUrl(thumbKey(eventId, id));

const canDeletePhoto = (
  row: { photo: typeof photo.$inferSelect; event: typeof event.$inferSelect },
  user: CurrentUser,
) =>
  canDeleteEvent(row.event, user) ||
  (!isAdminOnly(row.event) && row.photo.uploadedBy === user.id);

export const toEvent = (
  row: typeof event.$inferSelect,
  user: CurrentUser,
): EventItem => ({
  id: row.id,
  title: row.title,
  date: row.date,
  location: row.location,
  description: row.description,
  isPrivate: row.isPrivate,
  canEdit: canEdit(row, user),
  canDelete: canDeleteEvent(row, user),
  mustStayPublic: isAdminOnly(row) && !user.isAdmin,
  shareToken: row.isShared && !row.isPrivate ? row.shareToken : null,
});

export async function toPhoto(
  row: typeof photo.$inferSelect,
  canDelete: boolean,
): Promise<Photo> {
  const [url, thumbUrl] = await Promise.all([
    signedUrl(photoKey(row.eventId, row.id)),
    signedUrl(thumbKey(row.eventId, row.id)),
  ]);
  const { id, width, height, size } = row;
  return { id, width, height, size, url, thumbUrl, canDelete };
}

/**
 * Condition for the events that a user may see. Every query needs it. Admins
 * get no exception: they only see private events they were added to.
 */
export const visibleTo = (user: CurrentUser) =>
  or(
    eq(event.isPrivate, false),
    eq(event.createdBy, user.id),
    inArray(
      event.id,
      db()
        .select({ id: eventTag.eventId })
        .from(eventTag)
        .where(eq(eventTag.userId, user.id)),
    ),
    inArray(
      event.id,
      db()
        .select({ id: eventGroup.eventId })
        .from(eventGroup)
        .innerJoin(groupMember, eq(eventGroup.groupId, groupMember.groupId))
        .where(eq(groupMember.userId, user.id)),
    ),
  );

/** Private events look the same as missing ones to everybody else. */
export async function findEvent(id: string, user: CurrentUser) {
  const [row] = await db()
    .select()
    .from(event)
    .where(and(eq(event.id, id), visibleTo(user)));
  if (!row) throw new NotFoundError();
  return row;
}

export async function findEditableEvent(id: string, user: CurrentUser) {
  const row = await findEvent(id, user);
  if (!canEdit(row, user)) throw new ForbiddenError();
  return row;
}

export async function getEvent(id: string, user: CurrentUser) {
  const [row] = await db()
    .select()
    .from(event)
    .where(and(eq(event.id, id), visibleTo(user)));
  return row ? toEvent(row, user) : null;
}

export async function listEvents(
  user: CurrentUser,
  where?: SQL,
): Promise<EventSummary[]> {
  const ranked = db()
    .select({
      id: photo.id,
      eventId: photo.eventId,
      rank: sql<number>`row_number() over (partition by ${photo.eventId} order by ${photo.createdAt} desc, ${photo.id} desc)::int`.as(
        "rank",
      ),
    })
    .from(photo)
    .as("ranked");
  const [events, counts, covers] = await Promise.all([
    db()
      .select()
      .from(event)
      .where(and(where, visibleTo(user)))
      .orderBy(desc(event.date), desc(event.createdAt)),
    db()
      .select({ eventId: photo.eventId, count: count() })
      .from(photo)
      .groupBy(photo.eventId),
    db()
      .select()
      .from(ranked)
      .where(sql`${ranked.rank} <= ${COVER_COUNT}`)
      .orderBy(ranked.rank),
  ]);
  return Promise.all(
    events.map(
      async ({ id, title, date, location, description, isPrivate }) => ({
        id,
        title,
        date,
        location,
        description,
        isPrivate,
        photoCount: counts.find((row) => row.eventId === id)?.count ?? 0,
        covers: await Promise.all(
          covers
            .filter((row) => row.eventId === id)
            .map(async (row) => ({
              id: row.id,
              thumbUrl: await signedUrl(thumbKey(id, row.id)),
            })),
        ),
      }),
    ),
  );
}

export async function createEvent(input: EventInput, user: CurrentUser) {
  const [row] = await db()
    .insert(event)
    .values({ ...input, id: newId(), createdBy: user.id })
    .returning();
  return toEvent(row!, user);
}

export async function updateEvent(
  id: string,
  input: EventInput,
  user: CurrentUser,
) {
  const parent = await findEditableEvent(id, user);
  // Otherwise the creator could delete everything after making it private
  if (input.isPrivate && isAdminOnly(parent) && !user.isAdmin) {
    throw new ForbiddenError();
  }
  const row = await db().transaction(async (tx) => {
    const [saved] = await tx
      .update(event)
      // The link does not come back by itself when the event is public again
      .set({ ...input, ...(input.isPrivate && { isShared: false }) })
      .where(eq(event.id, id))
      .returning();
    if (!saved) throw new NotFoundError();
    if (input.isPrivate && !parent.isPrivate) {
      // Everybody may mark people on a public event, also themselves. From now
      // on a mark gives access, so only those by the creator stay.
      await tx
        .delete(eventTag)
        .where(
          and(
            eq(eventTag.eventId, id),
            sql`${eventTag.taggedBy} is distinct from ${parent.createdBy}`,
          ),
        );
      await dropLostPhotoTags(tx, [id]);
    }
    return saved;
  });
  return toEvent(row, user);
}

export async function deleteEvent(id: string, user: CurrentUser) {
  const parent = await findEditableEvent(id, user);
  if (!canDeleteEvent(parent, user)) throw new ForbiddenError();
  const photos = await db()
    .select({ id: photo.id })
    .from(photo)
    .where(eq(photo.eventId, id));
  // Images first: if R2 fails, the event is still there and can be retried
  await deleteObjects(
    photos.flatMap((row) => [photoKey(id, row.id), thumbKey(id, row.id)]),
  );
  await db().delete(event).where(eq(event.id, id));
}

export async function photosWhere(where: SQL | undefined, user: CurrentUser) {
  const rows = await db()
    .select()
    .from(photo)
    .innerJoin(event, eq(photo.eventId, event.id))
    .where(and(where, visibleTo(user)))
    .orderBy(desc(photo.createdAt), desc(photo.id));
  return Promise.all(
    rows.map((row) => toPhoto(row.photo, canDeletePhoto(row, user))),
  );
}

export const listPhotos = (eventId: string, user: CurrentUser) =>
  photosWhere(eq(photo.eventId, eventId), user);

/** Loads a photo together with what the user may do with it. */
export async function findPhoto(id: string, user: CurrentUser) {
  const [row] = await db()
    .select()
    .from(photo)
    .innerJoin(event, eq(photo.eventId, event.id))
    .where(and(eq(photo.id, id), visibleTo(user)));
  if (!row) throw new NotFoundError();
  return { ...row, canDelete: canDeletePhoto(row, user) };
}

export async function usedStorage() {
  const [[photos], [avatars]] = await Promise.all([
    db()
      .select({
        bytes: sql<string>`coalesce(sum(${photo.size}::bigint + ${photo.thumbSize}), 0)`,
      })
      .from(photo),
    db()
      .select({
        bytes: sql<string>`coalesce(sum(${userTable.avatarSize}), 0)`,
      })
      .from(userTable),
  ]);
  return Number(photos?.bytes) + Number(avatars?.bytes);
}

export async function requireStorage(bytes: number) {
  if ((await usedStorage()) + bytes > STORAGE_LIMIT) {
    throw new StorageFullError();
  }
}

export type PhotoUpload = {
  width: number;
  height: number;
  full: { data: ArrayBuffer; type: string };
  thumb: { data: ArrayBuffer; type: string };
};

/** The caller has checked that somebody may add photos to the event. */
export async function storePhoto(
  eventId: string,
  { full, thumb, width, height }: PhotoUpload,
  origin: { uploadedBy: string | null; onPage: boolean },
) {
  const size = full.data.byteLength;
  const thumbSize = thumb.data.byteLength;
  await requireStorage(size + thumbSize);

  const id = newId();
  const keys = [photoKey(eventId, id), thumbKey(eventId, id)] as const;
  try {
    await putObject(keys[0], full.data, full.type);
    await putObject(keys[1], thumb.data, thumb.type);
    const [row] = await db()
      .insert(photo)
      .values({ ...origin, id, eventId, width, height, size, thumbSize })
      .returning();
    return row!;
  } catch (error) {
    // Do not leave images behind that no list shows
    await deleteObjects([...keys]).catch(() => undefined);
    throw error;
  }
}

export async function addPhoto(
  eventId: string,
  upload: PhotoUpload,
  onPage: boolean,
  user: CurrentUser,
) {
  const parent = await findEvent(eventId, user);
  const row = await storePhoto(eventId, upload, {
    uploadedBy: user.id,
    onPage,
  });
  return toPhoto(row, canDeletePhoto({ photo: row, event: parent }, user));
}

export async function deletePhoto(id: string, user: CurrentUser) {
  const { photo: row, canDelete } = await findPhoto(id, user);
  if (!canDelete) throw new ForbiddenError();
  await deleteObjects([thumbKey(row.eventId, id), photoKey(row.eventId, id)]);
  await db().delete(photo).where(eq(photo.id, id));
}
