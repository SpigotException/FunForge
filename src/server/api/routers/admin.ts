import { asc, count, eq, sum } from "drizzle-orm";

import { adminProcedure, createTRPCRouter } from "~/server/api/trpc";
import { db } from "~/server/db";
import { event, photo, user } from "~/server/db/schema";
import { avatarUrl } from "~/server/people";
import { usedStorage } from "~/server/events";
import { STORAGE_LIMIT } from "~/variant/storage";

/** Changes to accounts go through Better Auth's own admin endpoints. */
export const adminRouter = createTRPCRouter({
  overview: adminProcedure.query(async () => {
    const events = db()
      .select({ userId: event.createdBy, count: count().as("event_count") })
      .from(event)
      .groupBy(event.createdBy)
      .as("events");
    const photos = db()
      .select({
        userId: photo.uploadedBy,
        count: count().as("photo_count"),
        bytes: sum(photo.size).as("photo_bytes"),
      })
      .from(photo)
      .groupBy(photo.uploadedBy)
      .as("photos");
    const [users, usedBytes] = await Promise.all([
      db()
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          avatar: user.avatar,
          role: user.role,
          banned: user.banned,
          createdAt: user.createdAt,
          eventCount: events.count,
          photoCount: photos.count,
          photoBytes: photos.bytes,
        })
        .from(user)
        .leftJoin(events, eq(events.userId, user.id))
        .leftJoin(photos, eq(photos.userId, user.id))
        .orderBy(asc(user.createdAt)),
      usedStorage(),
    ]);
    return {
      usedBytes,
      limitBytes: STORAGE_LIMIT,
      users: await Promise.all(
        users.map(async (row) => ({
          id: row.id,
          name: row.name,
          email: row.email,
          avatarUrl: await avatarUrl(row.id, row.avatar),
          createdAt: row.createdAt,
          isAdmin: row.role === "admin",
          isBanned: !!row.banned,
          eventCount: row.eventCount ?? 0,
          photoCount: row.photoCount ?? 0,
          photoBytes: Number(row.photoBytes ?? 0),
        })),
      ),
    };
  }),
});
