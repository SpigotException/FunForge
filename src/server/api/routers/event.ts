import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { eventInput } from "~/lib/types";
import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import {
  createEvent,
  deleteEvent,
  deletePhoto,
  getEvent,
  ID_PATTERN,
  listEvents,
  listPhotos,
  PHOTO_ID_PATTERN,
  saveEvent,
} from "~/server/events";

const id = z.string().regex(ID_PATTERN);

export const eventRouter = createTRPCRouter({
  list: protectedProcedure.query(() => listEvents()),

  get: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(({ input }) =>
      ID_PATTERN.test(input.id) ? getEvent(input.id) : null,
    ),

  create: protectedProcedure
    .input(eventInput)
    .mutation(({ input }) => createEvent(input)),

  update: protectedProcedure
    .input(eventInput.extend({ id }))
    .mutation(async ({ input }) => {
      const event = await getEvent(input.id);
      if (!event) throw new TRPCError({ code: "NOT_FOUND" });
      return saveEvent({ ...event, ...input });
    }),

  delete: protectedProcedure
    .input(z.object({ id }))
    .mutation(({ input }) => deleteEvent(input.id)),

  photos: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(({ input }) =>
      ID_PATTERN.test(input.id) ? listPhotos(input.id) : [],
    ),

  deletePhoto: protectedProcedure
    .input(z.object({ eventId: id, id: z.string().regex(PHOTO_ID_PATTERN) }))
    .mutation(({ input }) => deletePhoto(input.eventId, input.id)),
});
