import "server-only";

import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";

import { type Person } from "~/lib/types";
import { type CurrentUser } from "./auth";
import { db } from "./db";
import { event, eventTag, user } from "./db/schema";
import {
  findEditableEvent,
  listEvents,
  listPagePhotos,
  newId,
  NotFoundError,
  requireStorage,
} from "./events";
import { deleteObjects, putObject, signedUrl } from "./r2";

const SEARCH_LIMIT = 8;

const avatarKey = (userId: string, id: string) => `avatars/${userId}/${id}`;

export const avatarUrl = async (userId: string, avatar?: string | null) =>
  avatar ? signedUrl(avatarKey(userId, avatar)) : null;

export const personColumns = {
  id: user.id,
  name: user.name,
  avatar: user.avatar,
};

export const toPerson = async (row: {
  id: string;
  name: string;
  avatar: string | null;
}): Promise<Person> => ({
  id: row.id,
  name: row.name,
  avatarUrl: await avatarUrl(row.id, row.avatar),
});

/** Finds people by name and events by title or place. */
export async function search(query: string) {
  const pattern = `%${query.replace(/[\\%_]/g, "\\$&")}%`;
  const [people, events] = await Promise.all([
    db()
      .select(personColumns)
      .from(user)
      .where(and(ilike(user.name, pattern), sql`${user.banned} is not true`))
      .orderBy(asc(user.name))
      .limit(SEARCH_LIMIT),
    db()
      .select({
        id: event.id,
        title: event.title,
        date: event.date,
        location: event.location,
      })
      .from(event)
      .where(or(ilike(event.title, pattern), ilike(event.location, pattern)))
      .orderBy(desc(event.date))
      .limit(SEARCH_LIMIT),
  ]);
  return { people: await Promise.all(people.map(toPerson)), events };
}

/** The page of a user with the chosen photos and the events they are on */
export async function getProfile(id: string, viewer: CurrentUser) {
  const [row] = await db()
    .select(personColumns)
    .from(user)
    .where(eq(user.id, id));
  if (!row) return null;
  const [person, photos, events] = await Promise.all([
    toPerson(row),
    listPagePhotos(id, viewer),
    listEvents(
      inArray(
        event.id,
        db()
          .select({ id: eventTag.eventId })
          .from(eventTag)
          .where(eq(eventTag.userId, id)),
      ),
    ),
  ]);
  return { person, photos, events, isMe: id === viewer.id };
}

export async function listTags(eventId: string, viewer: CurrentUser) {
  const rows = await db()
    .select({
      ...personColumns,
      taggedBy: eventTag.taggedBy,
      createdBy: event.createdBy,
    })
    .from(eventTag)
    .innerJoin(user, eq(eventTag.userId, user.id))
    .innerJoin(event, eq(eventTag.eventId, event.id))
    .where(eq(eventTag.eventId, eventId))
    .orderBy(asc(eventTag.createdAt), asc(user.name));
  return Promise.all(
    rows.map(async (row) => ({
      ...(await toPerson(row)),
      canRemove:
        viewer.isAdmin ||
        [row.id, row.taggedBy, row.createdBy].includes(viewer.id),
    })),
  );
}

export async function addTag(
  eventId: string,
  userId: string,
  viewer: CurrentUser,
) {
  const [[parent], [person]] = await Promise.all([
    db().select({ id: event.id }).from(event).where(eq(event.id, eventId)),
    db().select({ id: user.id }).from(user).where(eq(user.id, userId)),
  ]);
  if (!parent || !person) throw new NotFoundError();
  await db()
    .insert(eventTag)
    .values({ eventId, userId, taggedBy: viewer.id })
    .onConflictDoNothing();
}

/** Allowed for the marked person, whoever marked them and event editors */
export async function removeTag(
  eventId: string,
  userId: string,
  viewer: CurrentUser,
) {
  const where = and(eq(eventTag.eventId, eventId), eq(eventTag.userId, userId));
  const [tag] = await db().select().from(eventTag).where(where);
  if (!tag) return;
  if (userId !== viewer.id && tag.taggedBy !== viewer.id) {
    await findEditableEvent(eventId, viewer);
  }
  await db().delete(eventTag).where(where);
}

export async function setAvatar(
  image: { data: ArrayBuffer; type: string },
  viewer: CurrentUser,
) {
  const size = image.data.byteLength;
  await requireStorage(size);
  const id = newId();
  const key = avatarKey(viewer.id, id);
  await putObject(key, image.data, image.type);
  try {
    await replaceAvatar(viewer.id, id, size);
  } catch (error) {
    await deleteObjects([key]).catch(() => undefined);
    throw error;
  }
}

export const removeAvatar = (viewer: CurrentUser) =>
  replaceAvatar(viewer.id, null, 0);

async function replaceAvatar(
  userId: string,
  avatar: string | null,
  avatarSize: number,
) {
  const old = await db().transaction(async (tx) => {
    const [row] = await tx
      .select({ avatar: user.avatar })
      .from(user)
      .where(eq(user.id, userId))
      .for("update");
    if (!row) throw new NotFoundError();
    await tx
      .update(user)
      .set({ avatar, avatarSize })
      .where(eq(user.id, userId));
    return row.avatar;
  });
  if (old) await deleteAvatarFile(userId, old);
}

/** The picture is already gone from the page, so a failure is only logged. */
export const deleteAvatarFile = (userId: string, avatar: string) =>
  deleteObjects([avatarKey(userId, avatar)]).catch((error) =>
    console.error("Old profile picture was not deleted:", error),
  );
