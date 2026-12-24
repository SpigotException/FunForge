import { z } from "zod";

import {
  createTRPCRouter,
  guestProcedure,
  protectedProcedure,
} from "~/server/api/trpc";
import { getSharedEvent, setShared } from "~/server/share";

export const shareRouter = createTRPCRouter({
  /** Works without an account */
  get: guestProcedure
    .input(z.object({ token: z.string().max(100) }))
    .query(({ input }) => getSharedEvent(input.token)),

  set: protectedProcedure
    .input(z.object({ eventId: z.string().max(100), isShared: z.boolean() }))
    .mutation(({ ctx, input }) =>
      setShared(input.eventId, input.isShared, ctx.user),
    ),
});
