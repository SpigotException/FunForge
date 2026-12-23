import { EventList } from "~/app/_components/event-list";
import { Gate } from "~/app/_components/gate";

export default function Home() {
  return (
    <Gate>
      <EventList />
    </Gate>
  );
}
