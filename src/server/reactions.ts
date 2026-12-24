import "server-only";

import { and, asc, count, eq, ne } from "drizzle-orm";

import { type PhotoDetails } from "~/lib/types";
import { type CurrentUser } from "~/variant/auth";
import { db } from "./db";
import { comment, reaction, user } from "./db/schema";
import { findPhoto, ForbiddenError, newId } from "./events";
import { listPhotoTags, personColumns, toPerson } from "./people";

export async function getPhotoDetails(
  photoId: string,
  viewer: CurrentUser,
): Promise<PhotoDetails> {
  const { canDelete, event } = await findPhoto(photoId, viewer);
  const [people, counts, [own], comments] = await Promise.all([
    listPhotoTags(photoId, viewer, canDelete),
    db()
      .select({ value: reaction.value, count: count() })
      .from(reaction)
      .where(eq(reaction.photoId, photoId))
      .groupBy(reaction.value),
    db()
      .select({ value: reaction.value })
      .from(reaction)
      .where(
        and(eq(reaction.photoId, photoId), eq(reaction.userId, viewer.id)),
      ),
    db()
      .select({ comment, author: personColumns })
      .from(comment)
      .innerJoin(user, eq(comment.userId, user.id))
      .where(eq(comment.photoId, photoId))
      .orderBy(asc(comment.createdAt), asc(comment.id)),
  ]);
  const countOf = (value: number) =>
    counts.find((row) => row.value === value)?.count ?? 0;
  return {
    likes: countOf(1),
    dislikes: countOf(-1),
    mine: own?.value ?? 0,
    eventId: event.id,
    people,
    comments: await Promise.all(
      comments.map(async (row) => ({
        id: row.comment.id,
        text: row.comment.text,
        createdAt: row.comment.createdAt,
        author: await toPerson(row.author),
        // Whoever may delete the photo also moderates its comments
        canDelete: canDelete || row.author.id === viewer.id,
      })),
    ),
  };
}

/** 1 likes, -1 dislikes and 0 takes the reaction back. */
export async function react(
  photoId: string,
  value: -1 | 0 | 1,
  viewer: CurrentUser,
) {
  await findPhoto(photoId, viewer);
  if (value === 0) {
    await db()
      .delete(reaction)
      .where(
        and(eq(reaction.photoId, photoId), eq(reaction.userId, viewer.id)),
      );
  } else {
    await db()
      .insert(reaction)
      .values({ photoId, userId: viewer.id, value })
      .onConflictDoUpdate({
        target: [reaction.photoId, reaction.userId],
        set: { value, createdAt: new Date() },
        // Liking again what is already liked is not news
        setWhere: ne(reaction.value, value),
      });
  }
}

export async function addComment(
  photoId: string,
  text: string,
  viewer: CurrentUser,
) {
  await findPhoto(photoId, viewer);
  await db()
    .insert(comment)
    .values({ id: newId(), photoId, userId: viewer.id, text });
}

export async function deleteComment(id: string, viewer: CurrentUser) {
  const [row] = await db().select().from(comment).where(eq(comment.id, id));
  if (!row) return;
  if (row.userId !== viewer.id) {
    const { canDelete } = await findPhoto(row.photoId, viewer);
    if (!canDelete) throw new ForbiddenError();
  }
  await db().delete(comment).where(eq(comment.id, id));
}
