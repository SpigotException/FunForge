import "server-only";

import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";

import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import { db } from "~/server/db";
import { event } from "~/server/db/schema";
import { findEditableEvent, newId, visibleTo } from "~/server/events";
import { place } from "./schema";

const id = z.string().max(100);

export const placeRouter = createTRPCRouter({
  /** The places of all events, newest event first */
  list: protectedProcedure.query(({ ctx }) =>
    db()
      .select({
        id: place.id,
        name: place.name,
        lat: place.lat,
        lng: place.lng,
        eventId: event.id,
        eventTitle: event.title,
        eventDate: event.date,
      })
      .from(place)
      .innerJoin(event, eq(place.eventId, event.id))
      .where(visibleTo(ctx.user))
      .orderBy(desc(event.date), asc(place.name)),
  ),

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
