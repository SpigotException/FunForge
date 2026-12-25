import "server-only";

import { and, asc, desc, eq, inArray, lte, sql } from "drizzle-orm";
import { z } from "zod";

import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import { db } from "~/server/db";
import { event, photo } from "~/server/db/schema";
import {
  findEditableEvent,
  newId,
  photoThumbUrl,
  visibleTo,
} from "~/server/events";
import { place } from "./schema";

/** Shown in the window on the map */
const PHOTO_COUNT = 6;

const id = z.string().max(100);

export const placeRouter = createTRPCRouter({
  /** The places of all events with some of their photos, newest event first */
  list: protectedProcedure.query(async ({ ctx }) => {
    // Counted over all events, so that no two have the same number
    const numbered = db()
      .select({
        id: event.id,
        number:
          sql<number>`row_number() over (order by ${event.createdAt}, ${event.id})::int`.as(
            "number",
          ),
      })
      .from(event)
      .as("numbered");
    const ranked = db()
      .select({
        id: photo.id,
        eventId: photo.eventId,
        rank: sql<number>`row_number() over (partition by ${photo.eventId} order by ${photo.createdAt} desc, ${photo.id} desc)::int`.as(
          "rank",
        ),
      })
      .from(photo)
      .where(
        inArray(photo.eventId, db().select({ id: place.eventId }).from(place)),
      )
      .as("ranked");
    const [places, photos] = await Promise.all([
      db()
        .select({
          id: place.id,
          name: place.name,
          lat: place.lat,
          lng: place.lng,
          eventId: event.id,
          eventTitle: event.title,
          eventDate: event.date,
          eventNumber: numbered.number,
        })
        .from(place)
        .innerJoin(event, eq(place.eventId, event.id))
        .innerJoin(numbered, eq(numbered.id, event.id))
        .where(visibleTo(ctx.user))
        .orderBy(desc(event.date), asc(event.id), asc(place.name)),
      db()
        .select()
        .from(ranked)
        .where(lte(ranked.rank, PHOTO_COUNT))
        .orderBy(ranked.rank),
    ]);
    return Promise.all(
      places.map(async (row) => ({
        ...row,
        photos: await Promise.all(
          photos
            .filter(({ eventId }) => eventId === row.eventId)
            .map(async ({ id }) => ({
              id,
              thumbUrl: await photoThumbUrl(row.eventId, id),
            })),
        ),
      })),
    );
  }),

  add: protectedProcedure
    .input(
      z.object({
        eventId: id,
        name: z.string().trim().min(1).max(80),
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await findEditableEvent(input.eventId, ctx.user);
      await db()
        .insert(place)
        .values({ ...input, id: newId() });
    }),

  remove: protectedProcedure
    .input(z.object({ id, eventId: id }))
    .mutation(async ({ ctx, input }) => {
      await findEditableEvent(input.eventId, ctx.user);
      await db()
        .delete(place)
        .where(and(eq(place.id, input.id), eq(place.eventId, input.eventId)));
    }),
});
