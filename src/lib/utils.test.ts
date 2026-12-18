import {
  computePlayerStats,
  computePlayerStatsArray,
  currentHalfSeason,
  currentSeason,
  formatDate,
  formatGameResult,
  halfSeasonDateRange,
  halfSeasonLabel,
  halfSeasonOf,
  isHalfSeason,
  seasonLabel,
  seasonOf,
  slugify,
} from "@/lib/utils"
import { makeGame } from "@/test-utils"

describe("utils", () => {
  it("slugify removes accents and normalizes whitespace", () => {
    expect(slugify("  AaBbCc & # ÅåÄäÖö (20€)")).toBe("aabbcc-aaaaoo-20")
  })

  describe("formatDate", () => {
    it("returns full format (day.month.year) by default", () => {
      expect(formatDate("2026-01-30T23:59:00")).toBe("30.1.2026")
      expect(formatDate("1980-04-12T08:36:25")).toBe("12.4.1980")
    })

    it("returns short format (day.month.) when format: 'short'", () => {
      expect(formatDate("2026-01-30T23:59:00", { format: "short" })).toBe("30.1.")
      expect(formatDate("1980-04-12T08:36:25", { format: "short" })).toBe("12.4.")
    })

    it("returns weekday format when format: 'weekday'", () => {
      expect(formatDate("2026-01-30T23:59:00", { format: "weekday" })).toBe("Perjantai 30.1.2026")
      expect(formatDate("1980-04-12T08:36:25", { format: "weekday" })).toBe("Lauantai 12.4.1980")
    })

    it("returns short weekday format when format: 'weekdayShort'", () => {
      expect(formatDate("2026-01-30T23:59:00", { format: "weekdayShort" })).toBe("Pe 30.1.2026")
      expect(formatDate("1980-04-12T08:36:25", { format: "weekdayShort" })).toBe("La 12.4.1980")
    })
  })

  it("formats a game result with an en dash", () => {
    expect(formatGameResult({ home: 64, away: 58 })).toBe("64–58")
  })
})

describe("seasons", () => {
  it("runs from July to June and is named by its starting year", () => {
    expect(seasonOf("2026-07-01")).toBe(2026)
    expect(seasonOf("2026-12-17")).toBe(2026)
    expect(seasonOf("2027-06-30")).toBe(2026)
    expect(seasonOf("2026-06-30")).toBe(2025)
  })

  it("resolves the ongoing season from a date", () => {
    expect(currentSeason(new Date(2026, 11, 17))).toBe(2026)
    expect(currentSeason(new Date(2027, 5, 30))).toBe(2026)
    expect(currentSeason(new Date(2027, 6, 1))).toBe(2027)
  })

  it("labels a season with both years", () => {
    expect(seasonLabel(2026)).toBe("2026–2027")
  })

  it("splits the season into syksy and kevät", () => {
    expect(halfSeasonOf("2026-07-01")).toBe("2026-2")
    expect(halfSeasonOf("2026-12-31")).toBe("2026-2")
    expect(halfSeasonOf("2027-01-01")).toBe("2027-1")
    expect(halfSeasonOf("2027-06-30")).toBe("2027-1")
    expect(currentHalfSeason(new Date(2026, 11, 17))).toBe("2026-2")
    expect(currentHalfSeason(new Date(2027, 0, 2))).toBe("2027-1")
    expect(halfSeasonLabel("2026-2")).toBe("Syksy 2026")
    expect(halfSeasonLabel("2027-1")).toBe("Kevät 2027")
  })

  it("gives the date range of a half season", () => {
    expect(halfSeasonDateRange("2026-2")).toEqual(["2026-07-01", "2027-01-01"])
    expect(halfSeasonDateRange("2027-1")).toEqual(["2027-01-01", "2027-07-01"])
  })

  it("validates half season keys", () => {
    expect(isHalfSeason("2026-2")).toBe(true)
    expect(isHalfSeason("2026-3")).toBe(false)
    expect(isHalfSeason("2026")).toBe(false)
  })
})

describe("computePlayerStats", () => {
  it("returns empty map when no games", () => {
    const result = computePlayerStats([])
    expect(result.size).toBe(0)
  })

  it("returns empty map when no confirmed assignments", () => {
    const games = [
      makeGame({
        officials: {
          poytakirja: { playerName: "Matti", handledBy: null, confirmedBy: null },
          kello: { playerName: "Teppo", handledBy: null, confirmedBy: null },
        },
      }),
    ]
    const result = computePlayerStats(games)
    expect(result.size).toBe(0)
  })

  it("counts only confirmed guardian assignments", () => {
    const games = [
      makeGame({
        officials: {
          poytakirja: { playerName: "Matti", handledBy: "guardian", confirmedBy: "Eeva" },
          kello: { playerName: "Teppo", handledBy: null, confirmedBy: null },
        },
      }),
    ]
    const result = computePlayerStats(games)
    expect(result.get("Matti")).toBe(1)
    expect(result.has("Teppo")).toBe(false)
  })

  it("counts only confirmed pool assignments", () => {
    const games = [
      makeGame({
        officials: {
          poytakirja: { playerName: "Matti", handledBy: "pool", confirmedBy: null },
          kello: null,
        },
      }),
    ]
    const result = computePlayerStats(games)
    expect(result.get("Matti")).toBe(1)
  })

  it("counts both roles for the same player", () => {
    const games = [
      makeGame({
        id: "g1",
        officials: {
          poytakirja: { playerName: "Matti", handledBy: "guardian", confirmedBy: "Eeva" },
          kello: null,
        },
      }),
      makeGame({
        id: "g2",
        officials: {
          poytakirja: null,
          kello: { playerName: "Matti", handledBy: "pool", confirmedBy: null },
        },
      }),
    ]
    const result = computePlayerStats(games)
    expect(result.get("Matti")).toBe(2)
  })

  it("counts the hyokkaysaika (24s shot clock) role", () => {
    const games = [
      makeGame({
        officials: {
          poytakirja: null,
          kello: null,
          hyokkaysaika: { playerName: "Aino", handledBy: "guardian", confirmedBy: "Eeva" },
        },
      }),
    ]
    const result = computePlayerStats(games)
    expect(result.get("Aino")).toBe(1)
  })

  it("counts all three roles for the same player", () => {
    const games = [
      makeGame({
        officials: {
          poytakirja: { playerName: "Matti", handledBy: "guardian", confirmedBy: "Eeva" },
          kello: { playerName: "Matti", handledBy: "pool", confirmedBy: null },
          hyokkaysaika: { playerName: "Matti", handledBy: "guardian", confirmedBy: "Liisa" },
        },
      }),
    ]
    const result = computePlayerStats(games)
    expect(result.get("Matti")).toBe(3)
  })

  it("ignores a missing hyokkaysaika key (legacy games)", () => {
    const games = [
      makeGame({
        // Legacy row created before the hyokkaysaika role existed
        officials: {
          poytakirja: { playerName: "Matti", handledBy: "guardian", confirmedBy: "Eeva" },
          kello: null,
        },
      }),
    ]
    const result = computePlayerStats(games)
    expect(result.get("Matti")).toBe(1)
    expect(result.size).toBe(1)
  })

  it("counts multiple players across multiple games", () => {
    const games = [
      makeGame({
        id: "g1",
        officials: {
          poytakirja: { playerName: "Matti", handledBy: "guardian", confirmedBy: "Eeva" },
          kello: { playerName: "Teppo", handledBy: "guardian", confirmedBy: "Liisa" },
        },
      }),
      makeGame({
        id: "g2",
        officials: {
          poytakirja: { playerName: "Matti", handledBy: "pool", confirmedBy: null },
          kello: { playerName: "Ville", handledBy: "guardian", confirmedBy: "Anna" },
        },
      }),
    ]
    const result = computePlayerStats(games)
    expect(result.get("Matti")).toBe(2)
    expect(result.get("Teppo")).toBe(1)
    expect(result.get("Ville")).toBe(1)
  })
})

describe("computePlayerStatsArray", () => {
  it("returns empty array when no games", () => {
    const result = computePlayerStatsArray([])
    expect(result).toEqual([])
  })

  it("sorts by count descending", () => {
    const games = [
      makeGame({
        id: "g1",
        officials: {
          poytakirja: { playerName: "Matti", handledBy: "guardian", confirmedBy: "E" },
          kello: { playerName: "Teppo", handledBy: "guardian", confirmedBy: "L" },
        },
      }),
      makeGame({
        id: "g2",
        officials: {
          poytakirja: { playerName: "Matti", handledBy: "pool", confirmedBy: null },
          kello: null,
        },
      }),
    ]
    const result = computePlayerStatsArray(games)
    expect(result[0]).toEqual({ name: "Matti", count: 2 })
    expect(result[1]).toEqual({ name: "Teppo", count: 1 })
  })

  it("sorts alphabetically when counts are equal", () => {
    const games = [
      makeGame({
        officials: {
          poytakirja: { playerName: "Zorro", handledBy: "guardian", confirmedBy: "E" },
          kello: { playerName: "Aino", handledBy: "guardian", confirmedBy: "L" },
        },
      }),
    ]
    const result = computePlayerStatsArray(games)
    expect(result[0].name).toBe("Aino")
    expect(result[1].name).toBe("Zorro")
  })

  it("includes roster players with zero confirmed shifts", () => {
    const games = [
      makeGame({
        officials: {
          poytakirja: { playerName: "Matti", handledBy: "guardian", confirmedBy: "E" },
          kello: null,
        },
      }),
    ]
    const result = computePlayerStatsArray(games, ["Matti", "Teppo", "  "])
    expect(result).toEqual([
      { name: "Matti", count: 1 },
      { name: "Teppo", count: 0 },
    ])
  })
})
