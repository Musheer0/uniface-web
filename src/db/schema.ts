import { relations } from "drizzle-orm";
import {
  pgTable,
  text,
  timestamp,
  boolean,
  index,
  integer,
  pgEnum
} from "drizzle-orm/pg-core";
import { createId } from "@paralleldrive/cuid2";
import { BlurMethod} from "@blurfield/js";
import { blur_methods } from "@/lib/backend-client";

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_userId_idx").on(table.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("account_userId_idx").on(table.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);

export const userRelations = relations(user, ({ many }) => ({
  sessions: many(session),
  accounts: many(account),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
  }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, {
    fields: [account.userId],
    references: [user.id],
  }),
}));

export const media_uploaded_type_enum = pgEnum("MEDIA_TYPE", [
  "USER",
  "GENERATED",
  "FACE"
])
export const media = pgTable("media", {
  // NOTE: ids are cuid2 strings (e.g. "b2oii1u8hkzsx9ycooi4g85q"), NOT UUIDs,
  // so this must stay `text` — a `uuid` column rejects every insert.
  id: text("id").primaryKey().$defaultFn(() => createId()),
  name: text().notNull(),
  object_key: text().notNull(),
  user_id: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  size: integer(),
  type: text(),
  uploaded_type:media_uploaded_type_enum().default("USER").notNull()
})
export const face = pgTable("face", {
  id: text("id").primaryKey().$defaultFn(() => createId()),
  name: text().notNull(),
  object_key: text().notNull(),
  user_id: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  media_id:text("media_id").notNull().references(()=>media.id,{onDelete:"cascade"})
})



export const blur_method_enum = pgEnum("blur_method", blur_methods)
export const generation_status = pgEnum("generation_status", [
  "PENDING",
  "STARTED",
  "FAILED",
  "COMPLETED"
])
import { sql } from "drizzle-orm";

export const generation = pgTable("generation", {
  id: text("id").primaryKey().$defaultFn(() => createId()),

  // cuid2 ids are hashed, so they cannot be used for chronological ordering.
  createdAt: timestamp("created_at").defaultNow().notNull(),

  blur_type: blur_method_enum().notNull(),

  face_id: text("face_id").references(() => face.id, {
    onDelete: "cascade",
  }),

  input_media_id: text("input_media_id")
    .notNull()
    .references(() => media.id, { onDelete: "cascade" }),

  /** `[start, end]` ranges in milliseconds (integer[] cannot hold fractions). */
  timestamps: integer()
    .array()
    .$type<number[][]>()
    .notNull()
    .default(sql`'{}'::integer[]`),

  is_video: boolean().notNull().default(false),

  user_id: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),

  status: generation_status().notNull().default("PENDING"),

  failure_reason: text(),
  time_take: integer(),

  output_media_id: text().references(() => media.id, {
    onDelete: "cascade",
  }),

  output_object_key: text(), //for fast preview 
  credits_consumed:integer().default(0)
});