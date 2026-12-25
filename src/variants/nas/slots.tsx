"use client";

import { MapIcon } from "lucide-react";
import Link from "next/link";

import { Button } from "~/components/ui/button";

// Places in the core where a version can show something of its own

/** In the header of the start page */
export const HeaderSlot = () => (
  <Button asChild variant="ghost" className="h-11 px-3">
    <Link href="/map">
      <MapIcon className="size-5" /> Karte
    </Link>
  </Button>
);

/** Below the description of an event */
export { EventPlaces as EventSlot } from "./event-places";
