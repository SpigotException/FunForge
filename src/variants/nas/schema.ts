import { doublePrecision, index, pgTable, text } from "drizzle-orm/pg-core";

// Relative, since drizzle-kit does not know the path aliases
import { event } from "../../server/db/schema";

/**
 * Places of an event on the map. The table only exists on the NAS: its
 * migrations are in ./drizzle, see drizzle.nas.config.ts.
 */
export const place = pgTable(
  "place",
  {
    id: text("id").primaryKey(),
    eventId: text("event_id")
      .notNull()
      .references(() => event.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
  },
  (table) => [index("place_event_id").on(table.eventId)],
);
