import "server-only";

import { createHash } from "node:crypto";

import {
  and,
  asc,
  desc,
  eq,
  ilike,
  inArray,
  notExists,
  or,
  type SQL,
  type SQLWrapper,
  sql,
} from "drizzle-orm";

import { type Person, type Tag } from "~/lib/types";
import { type CurrentUser } from "~/variant/auth";
import { db } from "./db";
import {
  event,
  eventGroup,
  eventTag,
  groupMember,
  photo,
  photoTag,
  user,
} from "./db/schema";
import {
  canEdit,
  findEvent,
  findPhoto,
  ForbiddenError,
  listEvents,
  newId,
  NotFoundError,
  photosWhere,
  requireStorage,
  visibleTo,
} from "./events";
import { deleteObjects, putObject, signedUrl } from "~/variant/storage";

const SEARCH_LIMIT = 8;

const avatarKey = (userId: string, id: string) => `avatars/${userId}/${id}`;

export const avatarUrl = async (userId: string, avatar?: string | null) =>
  avatar ? signedUrl(avatarKey(userId, avatar)) : null;

/**
 * Names can be chosen freely, so everybody also gets a code that they cannot
 * change. It comes from the account's id.
 */
export const personCode = (userId: string) => {
  const code = createHash("sha256").update(userId).digest("hex").slice(0, 8);
  return `${code.slice(0, 4)}-${code.slice(4)}`.toUpperCase();
};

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
  code: personCode(row.id),
  avatarUrl: await avatarUrl(row.id, row.avatar),
});

/** Condition for the people who may see an event */
const membersOf = (parent: typeof event.$inferSelect) =>
  parent.isPrivate
    ? or(
        parent.createdBy ? eq(user.id, parent.createdBy) : undefined,
        inArray(
          user.id,
          db()
            .select({ id: eventTag.userId })
            .from(eventTag)
            .where(eq(eventTag.eventId, parent.id)),
        ),
        inArray(
          user.id,
          db()
            .select({ id: groupMember.userId })
            .from(groupMember)
            .innerJoin(eventGroup, eq(eventGroup.groupId, groupMember.groupId))
            .where(eq(eventGroup.eventId, parent.id)),
        ),
      )
    : undefined;

/**
 * Finds people by name and events by title or place. With an event it only
 * finds people who may see that event.
 */
export async function search(
  query: string,
  viewer: CurrentUser,
  eventId?: string,
) {
  const members = eventId
    ? membersOf(await findEvent(eventId, viewer))
    : undefined;
  const pattern = `%${query.replace(/[\\%_]/g, "\\$&")}%`;
  const [people, events] = await Promise.all([
    db()
      .select(personColumns)
      .from(user)
      .where(
        and(
          ilike(user.name, pattern),
          sql`${user.banned} is not true`,
          members,
        ),
      )
      .orderBy(asc(user.name))
      .limit(SEARCH_LIMIT),
    db()
      .select({
        id: event.id,
        title: event.title,
        date: event.date,
        location: event.location,
        isPrivate: event.isPrivate,
      })
      .from(event)
      .where(
        and(
          or(ilike(event.title, pattern), ilike(event.location, pattern)),
          visibleTo(viewer),
        ),
      )
      .orderBy(desc(event.date))
      .limit(SEARCH_LIMIT),
  ]);
  return { people: await Promise.all(people.map(toPerson)), events };
}

/** The page of a user, without private events that the viewer may not see */
export async function getProfile(id: string, viewer: CurrentUser) {
  const [row] = await db()
    .select(personColumns)
    .from(user)
    .where(eq(user.id, id));
  if (!row) return null;
  const [person, photos, taggedPhotos, events] = await Promise.all([
    toPerson(row),
    photosWhere(and(eq(photo.uploadedBy, id), eq(photo.onPage, true)), viewer),
    photosWhere(
      inArray(
        photo.id,
        db()
          .select({ id: photoTag.photoId })
          .from(photoTag)
          .where(eq(photoTag.userId, id)),
      ),
      viewer,
    ),
    listEvents(
      viewer,
      inArray(
        event.id,
        db()
          .select({ id: eventTag.eventId })
          .from(eventTag)
          .where(eq(eventTag.userId, id)),
      ),
    ),
  ]);
  return { person, photos, taggedPhotos, events, isMe: id === viewer.id };
}

const toTag = async (
  row: Parameters<typeof toPerson>[0] & { taggedBy: string | null },
  viewer: CurrentUser,
  canRemove: boolean,
): Promise<Tag> => ({
  ...(await toPerson(row)),
  isMe: row.id === viewer.id,
  canRemove: canRemove || row.id === viewer.id || row.taggedBy === viewer.id,
});

export async function listTags(eventId: string, viewer: CurrentUser) {
  const parent = await findEvent(eventId, viewer);
  const rows = await db()
    .select({ ...personColumns, taggedBy: eventTag.taggedBy })
    .from(eventTag)
    .innerJoin(user, eq(eventTag.userId, user.id))
    .where(eq(eventTag.eventId, eventId))
    .orderBy(asc(eventTag.createdAt), asc(user.name));
  return Promise.all(
    rows.map((row) =>
      toTag(
        parent.isPrivate ? { ...row, taggedBy: null } : row,
        viewer,
        canEdit(parent, viewer),
      ),
    ),
  );
}

/** Everybody may mark people, but only editors let them into private events. */
export async function addTag(
  eventId: string,
  userId: string,
  viewer: CurrentUser,
) {
  const parent = await findEvent(eventId, viewer);
  if (parent.isPrivate && !canEdit(parent, viewer)) throw new ForbiddenError();
  await requirePerson(eq(user.id, userId));
  await db()
    .insert(eventTag)
    .values({ eventId, userId, taggedBy: viewer.id })
    .onConflictDoNothing();
}

async function requirePerson(where: SQL | undefined) {
  const [person] = await db().select({ id: user.id }).from(user).where(where);
  if (!person) throw new NotFoundError();
}

type Transaction = Parameters<
  Parameters<ReturnType<typeof db>["transaction"]>[0]
>[0];

/** Whoever is no longer in a private event is not on its photos either. */
export async function dropLostPhotoTags(
  tx: Transaction,
  eventIds: string[] | SQLWrapper,
) {
  await tx.delete(photoTag).where(
    inArray(
      photoTag.photoId,
      tx
        .select({ id: photo.id })
        .from(photo)
        .innerJoin(event, eq(photo.eventId, event.id))
        .where(
          and(
            inArray(event.id, eventIds),
            event.isPrivate,
            sql`${event.createdBy} is distinct from ${photoTag.userId}`,
            notExists(
              tx
                .select({ id: eventTag.userId })
                .from(eventTag)
                .where(
                  and(
                    eq(eventTag.eventId, event.id),
                    eq(eventTag.userId, photoTag.userId),
                  ),
                ),
            ),
            notExists(
              tx
                .select({ id: groupMember.userId })
                .from(groupMember)
                .innerJoin(
                  eventGroup,
                  eq(eventGroup.groupId, groupMember.groupId),
                )
                .where(
                  and(
                    eq(eventGroup.eventId, event.id),
                    eq(groupMember.userId, photoTag.userId),
                  ),
                ),
            ),
          ),
        ),
    ),
  );
}

/** Allowed for the marked person, whoever marked them and event editors */
export async function removeTag(
  eventId: string,
  userId: string,
  viewer: CurrentUser,
) {
  const parent = await findEvent(eventId, viewer);
  const where = and(eq(eventTag.eventId, eventId), eq(eventTag.userId, userId));
  const [tag] = await db().select().from(eventTag).where(where);
  if (!tag) return;
  // In a private event the mark is the access, so only editors take it away
  const isOwn = !parent.isPrivate && tag.taggedBy === viewer.id;
  if (userId !== viewer.id && !isOwn && !canEdit(parent, viewer)) {
    throw new ForbiddenError();
  }
  await db().transaction(async (tx) => {
    await tx.delete(eventTag).where(where);
    await dropLostPhotoTags(tx, [eventId]);
  });
}

/** The caller has checked that the viewer may see the photo. */
export async function listPhotoTags(
  photoId: string,
  viewer: CurrentUser,
  canRemove: boolean,
) {
  const rows = await db()
    .select({ ...personColumns, taggedBy: photoTag.taggedBy })
    .from(photoTag)
    .innerJoin(user, eq(photoTag.userId, user.id))
    .where(eq(photoTag.photoId, photoId))
    .orderBy(asc(photoTag.createdAt), asc(user.name));
  return Promise.all(rows.map((row) => toTag(row, viewer, canRemove)));
}

export async function addPhotoTag(
  photoId: string,
  userId: string,
  viewer: CurrentUser,
) {
  const { event: parent } = await findPhoto(photoId, viewer);
  await requirePerson(and(eq(user.id, userId), membersOf(parent)));
  await db()
    .insert(photoTag)
    .values({ photoId, userId, taggedBy: viewer.id })
    .onConflictDoNothing();
}

/** Allowed for the marked person, whoever marked them and photo editors */
export async function removePhotoTag(
  photoId: string,
  userId: string,
  viewer: CurrentUser,
) {
  const { canDelete } = await findPhoto(photoId, viewer);
  const where = and(eq(photoTag.photoId, photoId), eq(photoTag.userId, userId));
  const [tag] = await db().select().from(photoTag).where(where);
  if (!tag) return;
  if (!canDelete && ![userId, tag.taggedBy].includes(viewer.id)) {
    throw new ForbiddenError();
  }
  await db().delete(photoTag).where(where);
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
