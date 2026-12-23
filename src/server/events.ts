import "server-only";

import { randomBytes } from "node:crypto";

import { count, desc, eq, sql } from "drizzle-orm";

import {
  type EventInput,
  type EventItem,
  type EventSummary,
  type Photo,
} from "~/lib/types";
import { type CurrentUser } from "./auth";
import { db } from "./db";
import { event, photo } from "./db/schema";
import { deleteObjects, putObject, signedUrl } from "./r2";

/** R2 is free up to 10 GB */
export const STORAGE_LIMIT = 9_900_000_000;
const COVER_COUNT = 3;

export class StorageFullError extends Error {}
export class NotFoundError extends Error {}
export class ForbiddenError extends Error {}

const newId = () => randomBytes(12).toString("hex");
const photoKey = (eventId: string, id: string) => `photos/${eventId}/${id}`;
const thumbKey = (eventId: string, id: string) => `thumbs/${eventId}/${id}`;

const canEdit = (row: typeof event.$inferSelect, user: CurrentUser) =>
  user.isAdmin || row.createdBy === user.id;

const toEvent = (
  row: typeof event.$inferSelect,
  user: CurrentUser,
): EventItem => ({
  id: row.id,
  title: row.title,
  date: row.date,
  location: row.location,
  description: row.description,
  canEdit: canEdit(row, user),
});

async function toPhoto(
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

async function findEvent(id: string) {
  const [row] = await db().select().from(event).where(eq(event.id, id));
  return row;
}

async function editableEvent(id: string, user: CurrentUser) {
  const row = await findEvent(id);
  if (!row) throw new NotFoundError();
  if (!canEdit(row, user)) throw new ForbiddenError();
  return row;
}

export async function getEvent(id: string, user: CurrentUser) {
  const row = await findEvent(id);
  return row ? toEvent(row, user) : null;
}

export async function listEvents(): Promise<EventSummary[]> {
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
    db().select().from(event).orderBy(desc(event.date), desc(event.createdAt)),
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
    events.map(async ({ id, title, date, location, description }) => ({
      id,
      title,
      date,
      location,
      description,
      photoCount: counts.find((row) => row.eventId === id)?.count ?? 0,
      covers: await Promise.all(
        covers
          .filter((row) => row.eventId === id)
          .map(async (row) => ({
            id: row.id,
            thumbUrl: await signedUrl(thumbKey(id, row.id)),
          })),
      ),
    })),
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
  await editableEvent(id, user);
  const [row] = await db()
    .update(event)
    .set(input)
    .where(eq(event.id, id))
    .returning();
  if (!row) throw new NotFoundError();
  return toEvent(row, user);
}

export async function deleteEvent(id: string, user: CurrentUser) {
  await editableEvent(id, user);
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

export async function listPhotos(eventId: string, user: CurrentUser) {
  const parent = await findEvent(eventId);
  if (!parent) return [];
  const rows = await db()
    .select()
    .from(photo)
    .where(eq(photo.eventId, eventId))
    .orderBy(desc(photo.createdAt), desc(photo.id));
  return Promise.all(
    rows.map((row) =>
      toPhoto(row, canEdit(parent, user) || row.uploadedBy === user.id),
    ),
  );
}

export async function usedStorage() {
  const [row] = await db()
    .select({
      bytes: sql<string>`coalesce(sum(${photo.size}::bigint + ${photo.thumbSize}), 0)`,
    })
    .from(photo);
  return Number(row?.bytes);
}

export async function addPhoto(
  eventId: string,
  upload: {
    width: number;
    height: number;
    full: { data: ArrayBuffer; type: string };
    thumb: { data: ArrayBuffer; type: string };
  },
  user: CurrentUser,
) {
  const { full, thumb, width, height } = upload;
  const size = full.data.byteLength;
  const thumbSize = thumb.data.byteLength;

  if (!(await findEvent(eventId))) throw new NotFoundError();
  if ((await usedStorage()) + size + thumbSize > STORAGE_LIMIT) {
    throw new StorageFullError();
  }

  const id = newId();
  const keys = [photoKey(eventId, id), thumbKey(eventId, id)] as const;
  try {
    await putObject(keys[0], full.data, full.type);
    await putObject(keys[1], thumb.data, thumb.type);
    const [row] = await db()
      .insert(photo)
      .values({
        id,
        eventId,
        uploadedBy: user.id,
        width,
        height,
        size,
        thumbSize,
      })
      .returning();
    return await toPhoto(row!, true);
  } catch (error) {
    // Do not leave images behind that no list shows
    await deleteObjects([...keys]).catch(() => undefined);
    throw error;
  }
}

export async function deletePhoto(id: string, user: CurrentUser) {
  const [row] = await db()
    .select()
    .from(photo)
    .innerJoin(event, eq(photo.eventId, event.id))
    .where(eq(photo.id, id));
  if (!row) return;
  if (!canEdit(row.event, user) && row.photo.uploadedBy !== user.id) {
    throw new ForbiddenError();
  }
  await deleteObjects([
    thumbKey(row.photo.eventId, id),
    photoKey(row.photo.eventId, id),
  ]);
  await db().delete(photo).where(eq(photo.id, id));
}
