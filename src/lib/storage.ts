// API-based storage - data is stored in Postgres via API routes

import type { AdminStats } from "@/lib/admin-stats"
import { parseJsonResponse } from "@/lib/api"
import type { PublicReboundTracking } from "@/lib/rebounds"

export type OfficialAssignment = {
  playerName: string // Player whose turn it is
  handledBy: "guardian" | "pool" | null // Who handles the shift
  confirmedBy: string | null // Name (required for guardian, optional for pool)
  poolTaken?: boolean // Pool shift: a junior has agreed to do it, name may be unknown
}

export type Team = {
  id: string
  name: string
  // Slug used in URLs; missing on teams not yet backfilled (then id is used)
  slug?: string | null
  firstAidBagsEnabled?: boolean
  firstAidBagCount?: string
  shotClockEnabled?: boolean
  createdAt: string
}

export type Game = {
  id: string
  teamId: string
  divisionId: string
  homeTeam: string
  awayTeam: string
  isHomeGame: boolean
  date: string
  time: string
  location: string
  officials: {
    poytakirja: OfficialAssignment | null
    kello: OfficialAssignment | null
    // Optional so existing games without this role stay valid until backfilled.
    hyokkaysaika?: OfficialAssignment | null
  }
  rebounds?: PublicReboundTracking
  result?: GameResult | null
  createdAt: string
}

export type GameResult = {
  home: number
  away: number
}

export type Player = {
  id: string
  teamId: string
  name: string
  createdAt: string
}

export type User = {
  id: string
  email: string
  teams: { id: string; name: string }[]
}

// Teams
export async function getTeams(): Promise<Team[]> {
  const res = await fetch("/api/teams")
  return parseJsonResponse<Team[]>(res)
}

export async function getManagedTeams(): Promise<Team[]> {
  const res = await fetch("/api/teams/managed")
  return parseJsonResponse<Team[]>(res)
}

export async function createTeam(name: string): Promise<Team> {
  const res = await fetch("/api/teams", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  })
  return parseJsonResponse<Team>(res)
}

export async function deleteTeam(id: string): Promise<void> {
  const res = await fetch(`/api/teams/${id}`, { method: "DELETE" })
  if (!res.ok) {
    throw new Error("Joukkueen poisto epäonnistui")
  }
}

export async function updateTeamSettings(
  teamId: string,
  settings: {
    name?: string
    firstAidBagsEnabled?: boolean
    firstAidBagCount?: number
    shotClockEnabled?: boolean
  }
): Promise<Team> {
  const res = await fetch(`/api/teams/${teamId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(settings),
  })
  if (!res.ok) {
    const data = await res.json().catch(() => null)
    throw new Error(data?.error || "Joukkueen päivitys epäonnistui")
  }
  return parseJsonResponse<Team>(res)
}

// Team managers
export async function getTeamManagers(teamId: string): Promise<{ id: string; email: string }[]> {
  const res = await fetch(`/api/teams/${teamId}/managers`)
  return parseJsonResponse<{ id: string; email: string }[]>(res)
}

export async function addTeamManager(teamId: string, email: string): Promise<void> {
  const res = await fetch(`/api/teams/${teamId}/managers`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  })
  if (!res.ok) {
    const data = await res.json().catch(() => null)
    throw new Error(data?.error || "Käyttäjän lisääminen epäonnistui")
  }
}

export async function removeTeamManager(teamId: string, email: string): Promise<void> {
  const res = await fetch(`/api/teams/${teamId}/managers`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  })
  if (!res.ok) {
    const data = await res.json().catch(() => null)
    throw new Error(data?.error || "Käyttäjän poisto epäonnistui")
  }
}

// Users (admin-only)
export async function getUsers(): Promise<User[]> {
  const res = await fetch("/api/users")
  return parseJsonResponse<User[]>(res)
}

// Usage statistics (admin-only)
export async function getAdminStats(): Promise<AdminStats> {
  const res = await fetch("/api/admin-stats")
  return parseJsonResponse<AdminStats>(res)
}

// Selected team (localStorage for persistence)
const SELECTED_TEAM_KEY = "selectedTeamId"

export function getSelectedTeamId(): string | null {
  if (typeof window === "undefined") return null
  return localStorage.getItem(SELECTED_TEAM_KEY)
}

export function setSelectedTeamId(teamId: string | null): void {
  if (typeof window === "undefined") return
  if (teamId) {
    localStorage.setItem(SELECTED_TEAM_KEY, teamId)
  } else {
    localStorage.removeItem(SELECTED_TEAM_KEY)
  }
}

// Games (teamId required — API does not return all teams' games)
export async function getGames(teamId: string): Promise<Game[]> {
  const res = await fetch(`/api/games?teamId=${encodeURIComponent(teamId)}`)
  return parseJsonResponse<Game[]>(res)
}

export async function saveGames(
  games: Omit<Game, "id" | "createdAt" | "officials" | "teamId">[],
  teamId: string
): Promise<Game[]> {
  const res = await fetch("/api/games", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ games, teamId }),
  })
  return parseJsonResponse<Game[]>(res)
}

/** With `halfSeason` (e.g. "2026-2") only the team's games of that half season are deleted. */
export async function clearAllGames(teamId?: string, halfSeason?: string): Promise<void> {
  const seasonQuery = halfSeason ? `&halfSeason=${halfSeason}` : ""
  const url = teamId ? `/api/games?teamId=${teamId}${seasonQuery}` : "/api/games"
  const res = await fetch(url, { method: "DELETE" })
  if (!res.ok) {
    throw new Error("Otteluiden poisto epäonnistui")
  }
}

export async function updateOfficial(
  gameId: string,
  teamId: string,
  role: "poytakirja" | "kello" | "hyokkaysaika",
  assignment: OfficialAssignment | null
): Promise<Game> {
  const res = await fetch(`/api/games/${gameId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ officials: { [role]: assignment }, teamId }),
  })
  return parseJsonResponse<Game>(res)
}

export async function updateGameHomeStatus(gameId: string, isHomeGame: boolean): Promise<Game> {
  const res = await fetch(`/api/games/${gameId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ isHomeGame }),
  })
  return parseJsonResponse<Game>(res)
}

export async function updateGameDetails(
  gameId: string,
  updates: Pick<Game, "divisionId" | "homeTeam" | "awayTeam" | "date" | "time" | "location">
): Promise<Game> {
  const res = await fetch(`/api/games/${gameId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  })
  return parseJsonResponse<Game>(res)
}

export async function deleteGame(gameId: string): Promise<void> {
  const res = await fetch(`/api/games/${gameId}`, { method: "DELETE" })
  if (!res.ok) {
    throw new Error("Ottelun poisto epäonnistui")
  }
}

export async function getGame(gameId: string, token?: string | null): Promise<Game> {
  const headers: HeadersInit = {}
  if (token) headers["X-Rebound-Token"] = token
  const res = await fetch(`/api/games/${gameId}`, { headers })
  return parseJsonResponse<Game>(res)
}

type ReboundActionBody =
  | { action: "claim"; name: string; token?: string; takeOver?: boolean }
  | { action: "release"; token: string }
  | { action: "add"; token: string; basket: "home" | "away"; winner: "home" | "away" }
  | { action: "remove"; token: string; basket: "home" | "away"; winner: "home" | "away" }
  | { action: "trackBaskets"; token: string; enabled: boolean }

export type ReboundActionResult = PublicReboundTracking & { token?: string }

export async function saveGameResult(
  gameId: string,
  result: GameResult,
  token?: string | null
): Promise<Game> {
  const headers: HeadersInit = { "Content-Type": "application/json" }
  if (token) headers["X-Rebound-Token"] = token
  const res = await fetch(`/api/games/${gameId}/result`, {
    method: "POST",
    headers,
    body: JSON.stringify(result),
  })
  return parseJsonResponse<Game>(res)
}

export async function postReboundAction(
  gameId: string,
  body: ReboundActionBody
): Promise<ReboundActionResult> {
  const res = await fetch(`/api/games/${gameId}/rebounds`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
  return parseJsonResponse<ReboundActionResult>(res)
}

// Players (teamId required — API does not return all teams' players)
export async function getPlayers(teamId: string): Promise<Player[]> {
  const res = await fetch(`/api/players?teamId=${encodeURIComponent(teamId)}`)
  return parseJsonResponse<Player[]>(res)
}

export async function savePlayer(name: string, teamId: string): Promise<Player> {
  const res = await fetch("/api/players", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, teamId }),
  })
  return parseJsonResponse<Player>(res)
}

export async function deletePlayer(id: string): Promise<void> {
  const res = await fetch(`/api/players/${id}`, { method: "DELETE" })
  if (!res.ok) {
    throw new Error("Pelaajan poisto epäonnistui")
  }
}
