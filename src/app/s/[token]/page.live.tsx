import { type Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { SharedEventView } from "~/app/_components/shared-event-view";
import { getCurrentUser, isConfigured } from "~/variant/auth";
import { findSharedEvent } from "~/server/share";

export const metadata: Metadata = {
  // Only for people who were given the link
  robots: { index: false, follow: false },
};

export default async function SharedEventPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const user = await getCurrentUser(await headers());
  if (user) {
    // With an account the event has more to offer
    const event = await findSharedEvent(token).catch(() => null);
    redirect(event ? `/events/${event.id}` : "/");
  }
  if (!isConfigured()) redirect("/");
  return (
    <Suspense>
      <SharedEventView token={token} />
    </Suspense>
  );
}
