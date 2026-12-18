import type { Game, Team } from "@/db/schema"
import { getRoles } from "@/lib/pool-request"
import { hasReboundCounts, normalizeRebounds } from "@/lib/rebounds"

export type UsageStats = {
  games: number
  homeGames: number
  /** Official shifts needed in home games (2 or 3 per game depending on the shot clock). */
  shiftSlots: number
  /** Shifts a guardian does. */
  guardianShifts: number
  /** Shifts handed to the junior pool. */
  poolShifts: number
  /** Games with rebound statistics recorded. */
  statGames: number
  /** Games with a result recorded. */
  resultGames: number
}

export type TeamUsageStats = UsageStats & { id: string; name: string }

export type AdminStats = {
  total: UsageStats & { teams: number; statTeams: number }
  teams: TeamUsageStats[]
}

type StatsGame = Pick<Game, "teamId" | "isHomeGame" | "officials" | "rebounds" | "result">

const sum = (teams: UsageStats[], key: keyof UsageStats) =>
  teams.reduce((total, team) => total + team[key], 0)

export function computeAdminStats(
  teams: Pick<Team, "id" | "name" | "shotClockEnabled">[],
  games: StatsGame[]
): AdminStats {
  const teamStats = teams.map((team): TeamUsageStats => {
    const teamGames = games.filter((game) => game.teamId === team.id)
    const homeGames = teamGames.filter((game) => game.isHomeGame)
    const roles = getRoles(team.shotClockEnabled)
    const shifts = homeGames.flatMap((game) => roles.map((role) => game.officials[role]))

    return {
      id: team.id,
      name: team.name,
      games: teamGames.length,
      homeGames: homeGames.length,
      shiftSlots: shifts.length,
      guardianShifts: shifts.filter((shift) => shift?.handledBy === "guardian").length,
      poolShifts: shifts.filter((shift) => shift?.handledBy === "pool").length,
      statGames: teamGames.filter((game) => hasReboundCounts(normalizeRebounds(game.rebounds)))
        .length,
      resultGames: teamGames.filter((game) => game.result != null).length,
    }
  })

  return {
    total: {
      teams: teamStats.length,
      statTeams: teamStats.filter((team) => team.statGames > 0).length,
      games: sum(teamStats, "games"),
      homeGames: sum(teamStats, "homeGames"),
      shiftSlots: sum(teamStats, "shiftSlots"),
      guardianShifts: sum(teamStats, "guardianShifts"),
      poolShifts: sum(teamStats, "poolShifts"),
      statGames: sum(teamStats, "statGames"),
      resultGames: sum(teamStats, "resultGames"),
    },
    teams: teamStats,
  }
}
