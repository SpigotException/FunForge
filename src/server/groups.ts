import "server-only";

import { and, asc, eq, inArray, type SQL } from "drizzle-orm";

import { type Group, type GroupInput } from "~/lib/types";
import { type CurrentUser } from "./auth";
import { db } from "./db";
import { eventGroup, group, groupMember, user } from "./db/schema";
import {
  canEdit,
  findEvent,
  ForbiddenError,
  newId,
  NotFoundError,
} from "./events";
import { dropLostPhotoTags, personColumns, toPerson } from "./people";

async function groupsWhere(
  where: SQL | undefined,
  viewer: CurrentUser,
): Promise<Group[]> {
  const rows = await db()
    .select({ group, member: personColumns })
    .from(group)
    .innerJoin(groupMember, eq(groupMember.groupId, group.id))
    .innerJoin(user, eq(groupMember.userId, user.id))
    .where(where)
    .orderBy(asc(group.name), asc(group.id), asc(user.name));
  const groups = new Map<string, Group>();
  for (const row of rows) {
    const { id, name, createdBy } = row.group;
    const entry = groups.get(id) ?? {
      id,
      name,
      canEdit: createdBy === viewer.id,
      members: [],
    };
    entry.members.push(await toPerson(row.member));
    groups.set(id, entry);
  }
  return [...groups.values()];
}

const groupIdsOf = (userId: string) =>
  db()
    .select({ id: groupMember.groupId })
    .from(groupMember)
    .where(eq(groupMember.userId, userId));

/** The groups that the viewer belongs to */
export const listGroups = (viewer: CurrentUser) =>
  groupsWhere(inArray(group.id, groupIdsOf(viewer.id)), viewer);

/**
 * Only the creator may change a group. Admins get no exception, as they could
 * add themselves and so get into private events.
 */
async function requireOwnGroup(id: string, viewer: CurrentUser) {
  const [row] = await db()
    .select({ createdBy: group.createdBy })
    .from(group)
    .where(and(eq(group.id, id), inArray(group.id, groupIdsOf(viewer.id))));
  if (!row) throw new NotFoundError();
  if (row.createdBy !== viewer.id) throw new ForbiddenError();
}

/** Creates a group, or changes the one with the given id. */
export async function saveGroup(
  { id, name, memberIds }: GroupInput,
  viewer: CurrentUser,
) {
  if (id) await requireOwnGroup(id, viewer);
  const groupId = id ?? newId();
  await db().transaction(async (tx) => {
    await tx
      .insert(group)
      .values({ id: groupId, name, createdBy: viewer.id })
      .onConflictDoUpdate({ target: group.id, set: { name } });
    const members = await tx
      .select({ id: user.id })
      .from(user)
      // The creator always belongs to the group
      .where(inArray(user.id, [viewer.id, ...memberIds]));
    await tx.delete(groupMember).where(eq(groupMember.groupId, groupId));
    await tx
      .insert(groupMember)
      .values(members.map((row) => ({ groupId, userId: row.id })));
    if (id) await dropLostPhotoTags(tx, eventIdsOf(groupId));
  });
}

const eventIdsOf = (groupId: string) =>
  db()
    .select({ id: eventGroup.eventId })
    .from(eventGroup)
    .where(eq(eventGroup.groupId, groupId));

export async function deleteGroup(id: string, viewer: CurrentUser) {
  await requireOwnGroup(id, viewer);
  await db().transaction(async (tx) => {
    const events = await tx
      .delete(eventGroup)
      .where(eq(eventGroup.groupId, id))
      .returning({ id: eventGroup.eventId });
    await tx.delete(group).where(eq(group.id, id));
    if (events.length > 0) {
      await dropLostPhotoTags(
        tx,
        events.map((row) => row.id),
      );
    }
  });
}

/** Everybody in an event may see which groups, and so which people, are in. */
export async function listEventGroups(eventId: string, viewer: CurrentUser) {
  await findEvent(eventId, viewer);
  return groupsWhere(
    inArray(
      group.id,
      db()
        .select({ id: eventGroup.groupId })
        .from(eventGroup)
        .where(eq(eventGroup.eventId, eventId)),
    ),
    viewer,
  );
}

async function requireEditablePrivateEvent(id: string, viewer: CurrentUser) {
  const parent = await findEvent(id, viewer);
  if (!parent.isPrivate || !canEdit(parent, viewer)) throw new ForbiddenError();
}

/** Lets the members of one of the viewer's groups into a private event. */
export async function addEventGroup(
  eventId: string,
  groupId: string,
  viewer: CurrentUser,
) {
  await requireEditablePrivateEvent(eventId, viewer);
  const [own] = await db()
    .select({ id: group.id })
    .from(group)
    .where(
      and(eq(group.id, groupId), inArray(group.id, groupIdsOf(viewer.id))),
    );
  if (!own) throw new NotFoundError();
  await db()
    .insert(eventGroup)
    .values({ eventId, groupId })
    .onConflictDoNothing();
}

export async function removeEventGroup(
  eventId: string,
  groupId: string,
  viewer: CurrentUser,
) {
  await requireEditablePrivateEvent(eventId, viewer);
  await db().transaction(async (tx) => {
    await tx
      .delete(eventGroup)
      .where(
        and(eq(eventGroup.eventId, eventId), eq(eventGroup.groupId, groupId)),
      );
    await dropLostPhotoTags(tx, [eventId]);
  });
}
