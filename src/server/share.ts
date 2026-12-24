import "server-only";

import { randomBytes } from "node:crypto";

import { and, desc, eq, isNull, sql } from "drizzle-orm";

import { type EventItem, type SharedEvent } from "~/lib/types";
import { type CurrentUser } from "~/variant/auth";
import { db } from "./db";
import { event, photo } from "./db/schema";
import {
  findEditableEvent,
  ForbiddenError,
  NotFoundError,
  type PhotoUpload,
  StorageFullError,
  storePhoto,
  toEvent,
  toPhoto,
} from "./events";

/** Keeps a link that got into the wrong hands from filling the storage */
const GUEST_LIMIT = 2_000_000_000;

/** The event behind a link, for people without an account */
export async function findSharedEvent(token: string) {
  const [row] = await db()
    .select()
    .from(event)
    .where(
      and(
        eq(event.shareToken, token),
        eq(event.isShared, true),
        eq(event.isPrivate, false),
      ),
    );
  if (!row) throw new NotFoundError();
  return row;
}

/** Without names, comments and likes, which need an account */
export async function getSharedEvent(token: string): Promise<SharedEvent> {
  const row = await findSharedEvent(token);
  const photos = await db()
    .select()
    .from(photo)
    .where(eq(photo.eventId, row.id))
    .orderBy(desc(photo.createdAt), desc(photo.id));
  return {
    title: row.title,
    date: row.date,
    location: row.location,
    description: row.description,
    photos: await Promise.all(photos.map((item) => toPhoto(item, false))),
  };
}

export async function addGuestPhoto(token: string, upload: PhotoUpload) {
  const parent = await findSharedEvent(token);
  const [used] = await db()
    .select({
      bytes: sql<string>`coalesce(sum(${photo.size}::bigint + ${photo.thumbSize}), 0)`,
    })
    .from(photo)
    .where(and(eq(photo.eventId, parent.id), isNull(photo.uploadedBy)));
  const size = upload.full.data.byteLength + upload.thumb.data.byteLength;
  if (Number(used?.bytes) + size > GUEST_LIMIT) throw new StorageFullError();
  return toPhoto(
    await storePhoto(parent.id, upload, { uploadedBy: null, onPage: false }),
    false,
  );
}

/** Turns the link on or off. Turning it on again makes a new link. */
export async function setShared(
  id: string,
  isShared: boolean,
  user: CurrentUser,
): Promise<EventItem> {
  const parent = await findEditableEvent(id, user);
  if (parent.isPrivate) throw new ForbiddenError();
  if (parent.isShared === isShared) return toEvent(parent, user);
  const [row] = await db()
    .update(event)
    .set({
      isShared,
      ...(isShared && { shareToken: randomBytes(16).toString("hex") }),
    })
    .where(eq(event.id, id))
    .returning();
  if (!row) throw new NotFoundError();
  return toEvent(row, user);
}
