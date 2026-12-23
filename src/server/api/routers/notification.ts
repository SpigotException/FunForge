import { z } from "zod";

import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import {
  listNotifications,
  markNotificationsSeen,
} from "~/server/notifications";

export const notificationRouter = createTRPCRouter({
  list: protectedProcedure.query(({ ctx }) => listNotifications(ctx.user)),

  seen: protectedProcedure
    .input(z.object({ until: z.date() }))
    .mutation(({ ctx, input }) => markNotificationsSeen(input.until, ctx.user)),
});
