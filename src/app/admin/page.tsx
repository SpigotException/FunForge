import { type Metadata } from "next";
import { redirect } from "next/navigation";

import { Gate } from "~/app/_components/gate";
import { UserAdmin } from "~/app/_components/user-admin";

export const metadata: Metadata = { title: "Nutzer – FunForge" };

export default function AdminPage() {
  return (
    <Gate>
      {(user) => (user.isAdmin ? <UserAdmin user={user} /> : redirect("/"))}
    </Gate>
  );
}
