import { adminRouter } from "~/server/api/routers/admin";
import { eventRouter } from "~/server/api/routers/event";
import { groupRouter } from "~/server/api/routers/group";
import { notificationRouter } from "~/server/api/routers/notification";
import { peopleRouter } from "~/server/api/routers/people";
import { photoRouter } from "~/server/api/routers/photo";
import { shareRouter } from "~/server/api/routers/share";
import { createCallerFactory, createTRPCRouter } from "~/server/api/trpc";
import { variantRouters } from "~/variant/routers";

/**
 * This is the primary router for your server.
 *
 * All routers added in /api/routers should be manually added here.
 */
export const appRouter = createTRPCRouter({
  admin: adminRouter,
  event: eventRouter,
  group: groupRouter,
  notification: notificationRouter,
  people: peopleRouter,
  photo: photoRouter,
  share: shareRouter,
  ...variantRouters,
});

// export type definition of API
export type AppRouter = typeof appRouter;

/**
 * Create a server-side caller for the tRPC API.
 * @example
 * const trpc = createCaller(createContext);
 * const res = await trpc.event.list();
 *       ^? EventSummary[]
 */
export const createCaller = createCallerFactory(appRouter);
