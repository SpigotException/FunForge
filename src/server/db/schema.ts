import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

const time = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = time("created_at").notNull().defaultNow();
const updatedAt = time("updated_at").notNull().defaultNow();

// The first four tables belong to Better Auth, including its admin plugin

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: text("role"),
  banned: boolean("banned").default(false),
  banReason: text("ban_reason"),
  banExpires: time("ban_expires"),
  createdAt,
  updatedAt,
});

const userId = () =>
  text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" });

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    token: text("token").notNull().unique(),
    userId: userId(),
    expiresAt: time("expires_at").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    impersonatedBy: text("impersonated_by"),
    createdAt,
    updatedAt,
  },
  (table) => [index("session_user_id").on(table.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: userId(),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: time("access_token_expires_at"),
    refreshTokenExpiresAt: time("refresh_token_expires_at"),
    scope: text("scope"),
    /** Hash, never the password itself */
    password: text("password"),
    createdAt,
    updatedAt,
  },
  (table) => [index("account_user_id").on(table.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: time("expires_at").notNull(),
    createdAt,
    updatedAt,
  },
  (table) => [index("verification_identifier").on(table.identifier)],
);

export const event = pgTable("event", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  date: date("date", { mode: "string" }).notNull(),
  location: text("location").notNull(),
  description: text("description").notNull(),
  /** Empty once the account is deleted. Then only admins can change it. */
  createdBy: text("created_by").references(() => user.id, {
    onDelete: "set null",
  }),
  createdAt,
});

/** The images are in R2 as photos/<event>/<photo> and thumbs/<event>/<photo> */
export const photo = pgTable(
  "photo",
  {
    id: text("id").primaryKey(),
    eventId: text("event_id")
      .notNull()
      .references(() => event.id, { onDelete: "cascade" }),
    uploadedBy: text("uploaded_by").references(() => user.id, {
      onDelete: "set null",
    }),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    /** Bytes in R2 */
    size: integer("size").notNull(),
    thumbSize: integer("thumb_size").notNull(),
    createdAt,
  },
  (table) => [
    index("photo_event_id").on(table.eventId, table.createdAt),
    index("photo_uploaded_by").on(table.uploadedBy),
  ],
);
