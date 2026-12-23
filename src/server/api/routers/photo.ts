import { z } from "zod";

import { commentText } from "~/lib/types";
import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import {
  addComment,
  deleteComment,
  getPhotoDetails,
  react,
} from "~/server/reactions";

const byId = z.object({ id: z.string().max(100) });

export const photoRouter = createTRPCRouter({
  details: protectedProcedure
    .input(byId)
    .query(({ ctx, input }) => getPhotoDetails(input.id, ctx.user)),

  react: protectedProcedure
    .input(
      byId.extend({
        value: z.union([z.literal(-1), z.literal(0), z.literal(1)]),
      }),
    )
    .mutation(({ ctx, input }) => react(input.id, input.value, ctx.user)),

  comment: protectedProcedure
    .input(byId.extend({ text: commentText }))
    .mutation(({ ctx, input }) => addComment(input.id, input.text, ctx.user)),

  deleteComment: protectedProcedure
    .input(byId)
    .mutation(({ ctx, input }) => deleteComment(input.id, ctx.user)),
});
