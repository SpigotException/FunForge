import { Suspense } from "react";

import { EventView } from "~/app/_components/event-view";
import { Gate } from "~/app/_components/gate";

export default async function EventPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Gate>
      {() => (
        <Suspense>
          <EventView id={id} />
        </Suspense>
      )}
    </Gate>
  );
}
