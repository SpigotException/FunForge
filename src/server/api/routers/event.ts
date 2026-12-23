import { z } from "zod";

import { eventInput } from "~/lib/types";
import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import {
  createEvent,
  deleteEvent,
  deletePhoto,
  getEvent,
  listEvents,
  listPhotos,
  updateEvent,
} from "~/server/events";

const byId = z.object({ id: z.string().max(100) });

export const eventRouter = createTRPCRouter({
  list: protectedProcedure.query(({ ctx }) => listEvents(ctx.user)),

  get: protectedProcedure
    .input(byId)
    .query(({ ctx, input }) => getEvent(input.id, ctx.user)),

  create: protectedProcedure
    .input(eventInput)
    .mutation(({ ctx, input }) => createEvent(input, ctx.user)),

  update: protectedProcedure
    .input(eventInput.merge(byId))
    .mutation(({ ctx, input: { id, ...input } }) =>
      updateEvent(id, input, ctx.user),
    ),

  delete: protectedProcedure
    .input(byId)
    .mutation(({ ctx, input }) => deleteEvent(input.id, ctx.user)),

  photos: protectedProcedure
    .input(byId)
    .query(({ ctx, input }) => listPhotos(input.id, ctx.user)),

  deletePhoto: protectedProcedure
    .input(byId)
    .mutation(({ ctx, input }) => deletePhoto(input.id, ctx.user)),
});
