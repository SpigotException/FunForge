import { type Metadata } from "next";

import { Gate } from "~/app/_components/gate";
import { Groups } from "~/app/_components/groups";

export const metadata: Metadata = { title: "Gruppen – FunForge" };

export default function GroupsPage() {
  return <Gate>{(user) => <Groups user={user} />}</Gate>;
}
