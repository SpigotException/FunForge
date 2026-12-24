import { Suspense } from "react";

import { Gate } from "~/app/_components/gate";
import { Profile } from "~/app/_components/profile";

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Gate>
      {(user) => (
        <Suspense>
          <Profile id={id} user={user} />
        </Suspense>
      )}
    </Gate>
  );
}
