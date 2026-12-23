import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import {
  isConfigured,
  isPassword,
  SESSION_COOKIE,
  sessionToken,
} from "~/server/auth";

const MAX_FAILURES_PER_MINUTE = 20;
let failures: number[] = [];

export async function POST(request: NextRequest) {
  if (!isConfigured()) return new NextResponse(null, { status: 503 });

  failures = failures.filter((time) => time > Date.now() - 60_000);
  if (failures.length >= MAX_FAILURES_PER_MINUTE) {
    return new NextResponse(null, { status: 429 });
  }

  const body = z
    .object({ password: z.string().max(200) })
    .safeParse(await request.json().catch(() => null));
  if (!body.success || !isPassword(body.data.password)) {
    failures.push(Date.now());
    return new NextResponse(null, { status: 401 });
  }

  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(SESSION_COOKIE, sessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 180 * 24 * 60 * 60,
    path: "/",
  });
  return response;
}
