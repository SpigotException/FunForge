import { type Metadata } from "next";
import { Suspense } from "react";

import { Gate } from "~/app/_components/gate";
import { MapView } from "~/variants/nas/map-view";

export const metadata: Metadata = { title: "Karte – FunForge" };

export default function MapPage() {
  return (
    <Gate>
      {() => (
        <Suspense>
          <MapView />
        </Suspense>
      )}
    </Gate>
  );
}
