"use client";

import { createTRPCReact } from "@trpc/react-query";

import { type createTRPCRouter } from "~/server/api/trpc";
import { type variantRouters } from "./routers";

/**
 * The API parts of this version. They share the connection and the cache with
 * ~/trpc/react, but the core does not have to know them.
 */
export const nasApi =
  createTRPCReact<ReturnType<typeof createTRPCRouter<typeof variantRouters>>>();
