import { type EventItem } from "~/lib/types";

// Places in the core where a version can show something of its own

/** In the header of the start page */
export const HeaderSlot = () => null;

/** Below the description of an event */
export const EventSlot = (_props: { event: EventItem }) => null;
