import { z } from "zod";

import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import {
  addTag,
  getProfile,
  listTags,
  removeAvatar,
  removeTag,
  search,
} from "~/server/people";

const id = z.string().max(100);
const tag = z.object({ eventId: id, userId: id });

export const peopleRouter = createTRPCRouter({
  search: protectedProcedure
    .input(
      z.object({ query: z.string().trim().max(80), eventId: id.optional() }),
    )
    .query(({ ctx, input }) => search(input.query, ctx.user, input.eventId)),

  profile: protectedProcedure
    .input(z.object({ id }))
    .query(({ ctx, input }) => getProfile(input.id, ctx.user)),

  removeAvatar: protectedProcedure.mutation(({ ctx }) =>
    removeAvatar(ctx.user),
  ),

  tags: protectedProcedure
    .input(z.object({ eventId: id }))
    .query(({ ctx, input }) => listTags(input.eventId, ctx.user)),

  addTag: protectedProcedure
    .input(tag)
    .mutation(({ ctx, input }) =>
      addTag(input.eventId, input.userId, ctx.user),
    ),

  removeTag: protectedProcedure
    .input(tag)
    .mutation(({ ctx, input }) =>
      removeTag(input.eventId, input.userId, ctx.user),
    ),
});
