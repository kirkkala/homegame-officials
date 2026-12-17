import type { Game, GameResult } from "./storage"

/**
 * Converts a string to a URL-safe slug for use as an ID.
 * Uses Unicode normalization to handle all accented characters.
 */
export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

/** Format variants for Finnish date display. */
export type DateFormat = "full" | "short" | "weekday" | "weekdayShort"

const WEEKDAYS = [
  "Sunnuntai",
  "Maanantai",
  "Tiistai",
  "Keskiviikko",
  "Torstai",
  "Perjantai",
  "Lauantai",
]
const WEEKDAYS_SHORT = ["Su", "Ma", "Ti", "Ke", "To", "Pe", "La"]

/**
 * Formats a date string in Finnish locale.
 *
 * @param dateStr - ISO date string (e.g. "2026-01-30T23:59:00")
 * @param options.format - `"full"` = day.month.year, `"short"` = day.month., `"weekday"` = weekday day.month.year, `"weekdayShort"` = La 12.4.1980
 * @returns Formatted date string
 */
export function formatDate(dateStr: string, options: { format?: DateFormat } = {}): string {
  const { format = "full" } = options
  const date = new Date(dateStr)
  const day = date.getDate()
  const month = date.getMonth() + 1
  const year = date.getFullYear()

  if (format === "short") return `${day}.${month}.`
  if (format === "weekday" || format === "weekdayShort") {
    const weekdays = format === "weekdayShort" ? WEEKDAYS_SHORT : WEEKDAYS
    return `${weekdays[date.getDay()]} ${day}.${month}.${year}`
  }
  return `${day}.${month}.${year}`
}

export function formatGameResult(result: GameResult): string {
  return `${result.home}–${result.away}`
}

/**
 * A season runs from July to June and is identified by its starting year:
 * "2026-10-17" -> 2026, "2027-03-01" -> 2026.
 */
export function seasonOf(date: string): number {
  const year = Number(date.slice(0, 4))
  return Number(date.slice(5, 7)) >= 7 ? year : year - 1
}

export function currentSeason(now = new Date()): number {
  return now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1
}

/** 2026 -> "2026–2027" */
export const seasonLabel = (season: number) => `${season}–${season + 1}`

/**
 * A season has two halves, syyskausi (July–December) and kevätkausi (January–June). Games are
 * browsed and managed one half at a time: "2026-10-17" -> "2026-2", "2027-03-01" -> "2027-1".
 * The keys sort chronologically.
 */
export function halfSeasonOf(date: string): string {
  return `${date.slice(0, 4)}-${Number(date.slice(5, 7)) >= 7 ? 2 : 1}`
}

export function currentHalfSeason(now = new Date()): string {
  return `${now.getFullYear()}-${now.getMonth() >= 6 ? 2 : 1}`
}

/** "2026-2" -> "Syksy 2026", "2027-1" -> "Kevät 2027" */
export const halfSeasonLabel = (halfSeason: string) =>
  `${halfSeason.endsWith("-2") ? "Syksy" : "Kevät"} ${halfSeason.slice(0, 4)}`

export const isHalfSeason = (value: string) => /^\d{4}-[12]$/.test(value)

/** First date of the half season and the first date after it: "2026-2" -> ["2026-07-01", "2027-01-01"] */
export function halfSeasonDateRange(halfSeason: string): [string, string] {
  const year = Number(halfSeason.slice(0, 4))
  return halfSeason.endsWith("-2")
    ? [`${year}-07-01`, `${year + 1}-01-01`]
    : [`${year}-01-01`, `${year}-07-01`]
}

/**
 * Computes confirmed shift counts per player from a list of games.
 * Only counts assignments where handledBy is set ("guardian" or "pool").
 */
export function computePlayerStats(games: Game[]): Map<string, number> {
  const counts = new Map<string, number>()

  for (const game of games) {
    for (const assignment of Object.values(game.officials)) {
      if (assignment?.playerName && assignment.handledBy) {
        counts.set(assignment.playerName, (counts.get(assignment.playerName) || 0) + 1)
      }
    }
  }

  return counts
}

/**
 * Returns player stats as a sorted array for display (highest count first).
 * When `rosterNames` is set, every roster name is included with count 0 if they have no confirmed shifts yet.
 */
export function computePlayerStatsArray(
  games: Game[],
  rosterNames?: string[]
): { name: string; count: number }[] {
  const counts = computePlayerStats(games)
  if (rosterNames?.length) {
    for (const raw of rosterNames) {
      const name = raw.trim()
      if (!name || counts.has(name)) continue
      counts.set(name, 0)
    }
  }
  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort(
      (playerA, playerB) =>
        playerB.count - playerA.count || playerA.name.localeCompare(playerB.name, "fi")
    )
}
