import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  smallint,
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
  /** Profile picture, in R2 as avatars/<user>/<avatar> */
  avatar: text("avatar"),
  avatarSize: integer("avatar_size").notNull().default(0),
  /** Notifications after this are new */
  notificationsSeenAt: time("notifications_seen_at").notNull().defaultNow(),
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
  /** Only for its creator, the people marked on it and its groups */
  isPrivate: boolean("is_private").notNull().default(true),
  /**
   * Last part of the link for people without an account. It stays when the
   * link is turned off, since from then on only admins may delete.
   */
  shareToken: text("share_token").unique(),
  isShared: boolean("is_shared").notNull().default(false),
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
    /** Also shown on the uploader's own page */
    onPage: boolean("on_page").notNull().default(false),
    createdAt,
  },
  (table) => [
    index("photo_event_id").on(table.eventId, table.createdAt),
    index("photo_uploaded_by").on(table.uploadedBy),
  ],
);

/** People marked on an event. They are the members of a private event. */
export const eventTag = pgTable(
  "event_tag",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => event.id, { onDelete: "cascade" }),
    userId: userId(),
    taggedBy: text("tagged_by").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt,
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.userId] }),
    index("event_tag_user_id").on(table.userId),
  ],
);

/** People who can be added to private events together */
export const group = pgTable("group", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  /** Empty once the account is deleted. Then nobody can change the group. */
  createdBy: text("created_by").references(() => user.id, {
    onDelete: "set null",
  }),
  createdAt,
});

const groupId = () =>
  text("group_id")
    .notNull()
    .references(() => group.id, { onDelete: "cascade" });

/** The creator is always one of the members. */
export const groupMember = pgTable(
  "group_member",
  { groupId: groupId(), userId: userId() },
  (table) => [
    primaryKey({ columns: [table.groupId, table.userId] }),
    index("group_member_user_id").on(table.userId),
  ],
);

/** Groups whose members may see a private event */
export const eventGroup = pgTable(
  "event_group",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => event.id, { onDelete: "cascade" }),
    groupId: groupId(),
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.groupId] }),
    index("event_group_group_id").on(table.groupId),
  ],
);

const photoId = () =>
  text("photo_id")
    .notNull()
    .references(() => photo.id, { onDelete: "cascade" });

/** People marked on a photo */
export const photoTag = pgTable(
  "photo_tag",
  {
    photoId: photoId(),
    userId: userId(),
    taggedBy: text("tagged_by").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt,
  },
  (table) => [
    primaryKey({ columns: [table.photoId, table.userId] }),
    index("photo_tag_user_id").on(table.userId),
  ],
);

export const comment = pgTable(
  "comment",
  {
    id: text("id").primaryKey(),
    photoId: photoId(),
    userId: userId(),
    text: text("text").notNull(),
    createdAt,
  },
  (table) => [
    index("comment_photo_id").on(table.photoId, table.createdAt),
    index("comment_user_id").on(table.userId),
  ],
);

export const reaction = pgTable(
  "reaction",
  {
    photoId: photoId(),
    userId: userId(),
    /** 1 for a like, -1 for a dislike */
    value: smallint("value").notNull(),
    createdAt,
  },
  (table) => [
    primaryKey({ columns: [table.photoId, table.userId] }),
    index("reaction_user_id").on(table.userId),
  ],
);
