import { neon } from "@neondatabase/serverless"
import { and, eq, gte, lt, or } from "drizzle-orm"
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http"
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres"
import { Pool } from "pg"
import * as schema from "@/db/schema"
import { halfSeasonDateRange } from "@/lib/utils"

const connectionString = process.env.POSTGRES_URL ?? ""
if (!connectionString) {
  throw new Error("POSTGRES_URL is not set")
}

const isVercel = process.env.VERCEL === "1"

const db = isVercel
  ? drizzleNeon({ client: neon(connectionString), schema })
  : drizzlePg(new Pool({ connectionString, ssl: false }), { schema })

// Re-export types from schema
export type {
  BagHolder,
  FirstAidBags,
  FirstAidBagsData,
  Game,
  GameResult,
  OfficialAssignment,
  Officials,
  Player,
  ReboundSide,
  ReboundTracking,
  Team,
  TeamManager,
  User,
} from "@/db/schema"
export { db }

// ============ TEAMS ============

export async function getTeams() {
  return db.select().from(schema.teams).orderBy(schema.teams.name)
}

export async function getTeamById(id: string) {
  const result = await db.select().from(schema.teams).where(eq(schema.teams.id, id))
  return result[0] || null
}

/** Finds a team whose slug or internal id (= old slug) matches. */
export async function getTeamBySlugOrId(slug: string) {
  const result = await db
    .select()
    .from(schema.teams)
    .where(or(eq(schema.teams.slug, slug), eq(schema.teams.id, slug)))
  return result[0] || null
}

export async function createTeam(team: schema.NewTeam) {
  const result = await db.insert(schema.teams).values(team).returning()
  return result[0]
}

export async function deleteTeam(id: string) {
  // Games and players are deleted via cascade
  await db.delete(schema.teams).where(eq(schema.teams.id, id))
}

export async function updateTeamSettings(
  id: string,
  settings: {
    name?: string
    firstAidBagsEnabled?: boolean
    firstAidBagCount?: number
    shotClockEnabled?: boolean
  }
) {
  const updateData: Partial<schema.Team> = {}
  if (settings.name !== undefined) {
    updateData.name = settings.name
  }
  if (settings.firstAidBagsEnabled !== undefined) {
    updateData.firstAidBagsEnabled = settings.firstAidBagsEnabled
  }
  if (settings.firstAidBagCount !== undefined) {
    updateData.firstAidBagCount = String(Math.min(6, Math.max(1, settings.firstAidBagCount)))
  }
  if (settings.shotClockEnabled !== undefined) {
    updateData.shotClockEnabled = settings.shotClockEnabled
  }

  const result = await db
    .update(schema.teams)
    .set(updateData)
    .where(eq(schema.teams.id, id))
    .returning()
  return result[0]
}

// ============ USERS ============

export async function getUserByEmail(email: string) {
  const result = await db.select().from(schema.users).where(eq(schema.users.email, email))
  return result[0] || null
}

export async function getUserById(id: string) {
  const result = await db.select().from(schema.users).where(eq(schema.users.id, id))
  return result[0] || null
}

export async function createUser(user: schema.NewUser) {
  const result = await db.insert(schema.users).values(user).returning()
  return result[0]
}

export async function getUsers() {
  const rows = await db
    .select({
      id: schema.users.id,
      email: schema.users.email,
      teamId: schema.teams.id,
      teamName: schema.teams.name,
    })
    .from(schema.users)
    .leftJoin(schema.teamManagers, eq(schema.users.id, schema.teamManagers.userId))
    .leftJoin(schema.teams, eq(schema.teamManagers.teamId, schema.teams.id))
    .orderBy(schema.users.email, schema.teams.name)

  const byUser = new Map<
    string,
    { id: string; email: string; teams: { id: string; name: string }[] }
  >()
  for (const row of rows) {
    let user = byUser.get(row.id)
    if (!user) {
      user = { id: row.id, email: row.email, teams: [] }
      byUser.set(row.id, user)
    }
    if (row.teamId && row.teamName) {
      user.teams.push({ id: row.teamId, name: row.teamName })
    }
  }
  return Array.from(byUser.values())
}

// ============ TEAM MANAGERS ============

export async function getManagedTeams(userId: string) {
  const rows = await db
    .select({ team: schema.teams })
    .from(schema.teams)
    .innerJoin(schema.teamManagers, eq(schema.teams.id, schema.teamManagers.teamId))
    .where(eq(schema.teamManagers.userId, userId))
    .orderBy(schema.teams.name)
  return rows.map((row) => row.team)
}

export async function isUserTeamManager(userId: string, teamId: string) {
  const result = await db
    .select()
    .from(schema.teamManagers)
    .where(and(eq(schema.teamManagers.userId, userId), eq(schema.teamManagers.teamId, teamId)))
  return result.length > 0
}

export async function addTeamManager(teamId: string, userId: string) {
  await db.insert(schema.teamManagers).values({ teamId, userId }).onConflictDoNothing()
}

export async function removeTeamManager(teamId: string, userId: string) {
  await db
    .delete(schema.teamManagers)
    .where(and(eq(schema.teamManagers.teamId, teamId), eq(schema.teamManagers.userId, userId)))
}

export async function getTeamManagers(teamId: string) {
  const rows = await db
    .select({ id: schema.users.id, email: schema.users.email })
    .from(schema.teamManagers)
    .innerJoin(schema.users, eq(schema.teamManagers.userId, schema.users.id))
    .where(eq(schema.teamManagers.teamId, teamId))
    .orderBy(schema.users.email)
  return rows
}

// ============ GAMES ============

export async function getGames(teamId?: string) {
  if (teamId) {
    return db
      .select()
      .from(schema.games)
      .where(eq(schema.games.teamId, teamId))
      .orderBy(schema.games.date, schema.games.time)
  }
  return db.select().from(schema.games).orderBy(schema.games.date, schema.games.time)
}

export async function getGameById(id: string): Promise<schema.Game | null> {
  const result = await db.select().from(schema.games).where(eq(schema.games.id, id))
  return result[0] ?? null
}

export async function createGames(games: Omit<schema.NewGame, "createdAt">[], teamId: string) {
  if (games.length === 0) return []

  // Get existing games to check for duplicates
  const existingGames = await db.select().from(schema.games).where(eq(schema.games.teamId, teamId))

  const newGames = games.filter(
    (game) =>
      !existingGames.some(
        (existing) =>
          existing.date === game.date &&
          existing.time === game.time &&
          existing.homeTeam === game.homeTeam &&
          existing.awayTeam === game.awayTeam
      )
  )

  if (newGames.length === 0) return []

  const result = await db
    .insert(schema.games)
    .values(
      newGames.map((game) => ({
        ...game,
        teamId,
        officials: game.officials || { poytakirja: null, kello: null, hyokkaysaika: null },
      }))
    )
    .returning()

  return result
}

export async function updateGame(
  id: string,
  updates: {
    officials?: Partial<schema.Officials>
    isHomeGame?: boolean
    divisionId?: string
    homeTeam?: string
    awayTeam?: string
    date?: string
    time?: string
    location?: string
  }
) {
  const game = await getGameById(id)
  if (!game) return null

  const updateData: Partial<schema.Game> = {}

  if (updates.officials !== undefined) {
    updateData.officials = {
      poytakirja:
        updates.officials.poytakirja !== undefined
          ? updates.officials.poytakirja
          : game.officials.poytakirja,
      kello: updates.officials.kello !== undefined ? updates.officials.kello : game.officials.kello,
      hyokkaysaika:
        updates.officials.hyokkaysaika !== undefined
          ? updates.officials.hyokkaysaika
          : (game.officials.hyokkaysaika ?? null),
    }
  }

  if (updates.isHomeGame !== undefined) {
    updateData.isHomeGame = updates.isHomeGame
  }

  if (updates.divisionId !== undefined) {
    updateData.divisionId = updates.divisionId
  }

  if (updates.homeTeam !== undefined) {
    updateData.homeTeam = updates.homeTeam
  }

  if (updates.awayTeam !== undefined) {
    updateData.awayTeam = updates.awayTeam
  }

  if (updates.date !== undefined) {
    updateData.date = updates.date
  }

  if (updates.time !== undefined) {
    updateData.time = updates.time
  }

  if (updates.location !== undefined) {
    updateData.location = updates.location
  }

  const result = await db
    .update(schema.games)
    .set(updateData)
    .where(eq(schema.games.id, id))
    .returning()

  return result[0]
}

export async function updateGameResult(
  id: string,
  result: schema.GameResult
): Promise<schema.Game | null> {
  const updated = await db
    .update(schema.games)
    .set({ result })
    .where(eq(schema.games.id, id))
    .returning()
  return updated[0] ?? null
}

export async function updateGameRebounds(
  id: string,
  rebounds: schema.ReboundTracking
): Promise<schema.Game | null> {
  const updated = await db
    .update(schema.games)
    .set({ rebounds })
    .where(eq(schema.games.id, id))
    .returning()
  return updated[0] ?? null
}

export async function deleteGame(id: string) {
  await db.delete(schema.games).where(eq(schema.games.id, id))
}

/** With `halfSeason` (see halfSeasonOf) only the games of that half season are deleted. */
export async function deleteGamesByTeam(teamId: string, halfSeason?: string) {
  const [from, to] = halfSeason ? halfSeasonDateRange(halfSeason) : []
  await db
    .delete(schema.games)
    .where(
      from && to
        ? and(
            eq(schema.games.teamId, teamId),
            gte(schema.games.date, from),
            lt(schema.games.date, to)
          )
        : eq(schema.games.teamId, teamId)
    )
}

export async function deleteAllGames() {
  await db.delete(schema.games)
}

// ============ PLAYERS ============

export async function getPlayers(teamId?: string) {
  if (teamId) {
    return db
      .select()
      .from(schema.players)
      .where(eq(schema.players.teamId, teamId))
      .orderBy(schema.players.name)
  }
  return db.select().from(schema.players).orderBy(schema.players.name)
}

export async function getPlayerById(id: string) {
  const result = await db.select().from(schema.players).where(eq(schema.players.id, id))
  return result[0] || null
}

export async function createPlayer(id: string, name: string, teamId: string) {
  const result = await db.insert(schema.players).values({ id, name, teamId }).returning()
  return result[0]
}

export async function deletePlayer(id: string) {
  await db.delete(schema.players).where(eq(schema.players.id, id))
}

// ============ FIRST AID BAGS ============

export async function getFirstAidBagsData(teamId: string): Promise<schema.FirstAidBagsData> {
  const [row] = await db
    .select()
    .from(schema.firstAidBags)
    .where(eq(schema.firstAidBags.teamId, teamId))
  if (!row) return {}
  return row.data as schema.FirstAidBagsData
}

export async function updateBagHolder(
  teamId: string,
  bagNumber: number,
  holder: schema.BagHolder | null
): Promise<schema.FirstAidBagsData> {
  const current = await getFirstAidBagsData(teamId)
  const key = `bag${bagNumber}`
  const updated: schema.FirstAidBagsData = { ...current, [key]: holder }

  await db
    .insert(schema.firstAidBags)
    .values({ teamId, data: updated, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: schema.firstAidBags.teamId,
      set: { data: updated, updatedAt: new Date() },
    })

  return updated
}
