import { z } from "zod";

import { groupInput } from "~/lib/types";
import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import {
  addEventGroup,
  deleteGroup,
  listEventGroups,
  listGroups,
  removeEventGroup,
  saveGroup,
} from "~/server/groups";

const id = z.string().max(100);
const link = z.object({ eventId: id, groupId: id });

export const groupRouter = createTRPCRouter({
  list: protectedProcedure.query(({ ctx }) => listGroups(ctx.user)),

  save: protectedProcedure
    .input(groupInput)
    .mutation(({ ctx, input }) => saveGroup(input, ctx.user)),

  delete: protectedProcedure
    .input(z.object({ id }))
    .mutation(({ ctx, input }) => deleteGroup(input.id, ctx.user)),

  ofEvent: protectedProcedure
    .input(z.object({ eventId: id }))
    .query(({ ctx, input }) => listEventGroups(input.eventId, ctx.user)),

  addToEvent: protectedProcedure
    .input(link)
    .mutation(({ ctx, input }) =>
      addEventGroup(input.eventId, input.groupId, ctx.user),
    ),

  removeFromEvent: protectedProcedure
    .input(link)
    .mutation(({ ctx, input }) =>
      removeEventGroup(input.eventId, input.groupId, ctx.user),
    ),
});
