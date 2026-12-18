import {
  boolean,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core"

// Officials assignment stored as JSON
export type OfficialAssignment = {
  playerName: string
  handledBy: "guardian" | "pool" | null
  confirmedBy: string | null
  // Pool shift: a junior has agreed to do it (name may still be unknown). Optional, stored in jsonb.
  poolTaken?: boolean
}

export type Officials = {
  poytakirja: OfficialAssignment | null
  kello: OfficialAssignment | null
  // Optional so existing rows (created before this role existed) remain valid
  // until they are backfilled / updated.
  hyokkaysaika?: OfficialAssignment | null
}

// Teams
export const teams = pgTable(
  "teams",
  {
    // Internal key. For teams created before the naming policy this is the old name-based slug,
    // which keeps old shared ?team= links working. Never changes.
    id: text("id").primaryKey(),
    name: text("name").notNull(), // the team manager can change this
    // Public slug shown in URLs, e.g. "tytot-2014-stadi". Generated from the name when the
    // team is created and never changes. Null on teams created before slugs, until backfilled.
    slug: text("slug"),
    firstAidBagsEnabled: boolean("first_aid_bags_enabled").notNull().default(false),
    firstAidBagCount: text("first_aid_bag_count").notNull().default("3"), // 1-10
    // 24-second shot clock official (hyökkäysaika) — only needed for U13 and older
    shotClockEnabled: boolean("shot_clock_enabled").notNull().default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("teams_slug_idx").on(table.slug)]
)

// Users
export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(), // UUID
    email: text("email").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("users_email_idx").on(table.email)]
)

// Team managers (who can manage teams/games/players)
export const teamManagers = pgTable(
  "team_managers",
  {
    teamId: text("team_id")
      .references(() => teams.id, { onDelete: "cascade" })
      .notNull(),
    userId: text("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.teamId, table.userId] })]
)

// Rebound tracking (team-level, not per player)
export type ReboundSide = "home" | "away"

export type ReboundTracking = {
  homeOff: number
  homeDef: number
  awayOff: number
  awayDef: number
  counterName: string | null
  counterToken: string | null
  updatedAt: string | null
  trackBaskets: boolean
}

export const EMPTY_REBOUND_TRACKING: ReboundTracking = {
  homeOff: 0,
  homeDef: 0,
  awayOff: 0,
  awayDef: 0,
  counterName: null,
  counterToken: null,
  updatedAt: null,
  trackBaskets: false,
}

export type GameResult = {
  home: number
  away: number
}

// Games
export const games = pgTable("games", {
  id: text("id").primaryKey(), // UUID
  teamId: text("team_id")
    .references(() => teams.id, { onDelete: "cascade" })
    .notNull(),
  divisionId: text("division_id").notNull(),
  homeTeam: text("home_team").notNull(),
  awayTeam: text("away_team").notNull(),
  isHomeGame: boolean("is_home_game").notNull().default(false),
  date: text("date").notNull(), // ISO date string
  time: text("time").notNull(), // HH:mm format
  location: text("location").notNull(),
  officials: jsonb("officials")
    .$type<Officials>()
    .notNull()
    .default({ poytakirja: null, kello: null, hyokkaysaika: null }),
  rebounds: jsonb("rebounds").$type<ReboundTracking>().notNull().default(EMPTY_REBOUND_TRACKING),
  result: jsonb("result").$type<GameResult | null>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
})

// First aid bag holders (per team, jsonb for bag1..bagN)
export type BagHolder = { name: string; lastSeenAt: string }
export type FirstAidBagsData = Record<string, BagHolder | null>

export const firstAidBags = pgTable("first_aid_bags", {
  teamId: text("team_id")
    .references(() => teams.id, { onDelete: "cascade" })
    .primaryKey(),
  data: jsonb("data").$type<FirstAidBagsData>().notNull().default({}),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
})

// Players
export const players = pgTable("players", {
  id: text("id").primaryKey(), // UUID
  teamId: text("team_id")
    .references(() => teams.id, { onDelete: "cascade" })
    .notNull(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
})

// Types for TypeScript
export type Team = typeof teams.$inferSelect
export type NewTeam = typeof teams.$inferInsert
export type Game = typeof games.$inferSelect
export type NewGame = typeof games.$inferInsert
export type Player = typeof players.$inferSelect
export type NewPlayer = typeof players.$inferInsert
export type User = typeof users.$inferSelect
export type NewUser = typeof users.$inferInsert
export type TeamManager = typeof teamManagers.$inferSelect
export type FirstAidBags = typeof firstAidBags.$inferSelect
