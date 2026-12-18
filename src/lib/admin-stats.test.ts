import { EMPTY_REBOUND_TRACKING, type OfficialAssignment } from "@/db/schema"
import { computeAdminStats } from "./admin-stats"

const shift = (handledBy: OfficialAssignment["handledBy"]): OfficialAssignment => ({
  playerName: "Pelaaja",
  handledBy,
  confirmedBy: null,
})

const game = (overrides: Partial<Parameters<typeof computeAdminStats>[1][number]> = {}) => ({
  teamId: "t1",
  isHomeGame: true,
  officials: { poytakirja: null, kello: null, hyokkaysaika: null },
  rebounds: EMPTY_REBOUND_TRACKING,
  result: null,
  ...overrides,
})

const teams = [
  { id: "t1", name: "T14", shotClockEnabled: false },
  { id: "t2", name: "P15", shotClockEnabled: true },
]

describe("computeAdminStats", () => {
  it("returns zeros for a team without any data", () => {
    const stats = computeAdminStats(teams, [])

    expect(stats.total).toMatchObject({ teams: 2, statTeams: 0, games: 0, shiftSlots: 0 })
    expect(stats.teams[0]).toMatchObject({ id: "t1", name: "T14", games: 0, homeGames: 0 })
  })

  it("splits home game shifts between guardians and the junior pool", () => {
    const stats = computeAdminStats(teams, [
      game({ officials: { poytakirja: shift("guardian"), kello: shift("pool") } }),
      game({ officials: { poytakirja: shift("guardian"), kello: shift(null) } }),
      // Away games have no official shifts
      game({ isHomeGame: false, officials: { poytakirja: shift("guardian"), kello: null } }),
    ])

    expect(stats.teams[0]).toMatchObject({
      games: 3,
      homeGames: 2,
      shiftSlots: 4,
      guardianShifts: 2,
      poolShifts: 1,
    })
  })

  it("counts the shot clock shift only for teams that use it", () => {
    const officials = {
      poytakirja: shift("pool"),
      kello: shift("pool"),
      hyokkaysaika: shift("pool"),
    }
    const stats = computeAdminStats(teams, [game({ officials }), game({ teamId: "t2", officials })])

    expect(stats.teams[0]).toMatchObject({ shiftSlots: 2, poolShifts: 2 })
    expect(stats.teams[1]).toMatchObject({ shiftSlots: 3, poolShifts: 3 })
    expect(stats.total).toMatchObject({ shiftSlots: 5, poolShifts: 5, guardianShifts: 0 })
  })

  it("counts games with rebound statistics and results", () => {
    const stats = computeAdminStats(teams, [
      game({
        rebounds: { ...EMPTY_REBOUND_TRACKING, homeDef: 3 },
        result: { home: 50, away: 40 },
      }),
      game({ result: { home: 0, away: 0 } }),
      game({ teamId: "t2" }),
    ])

    expect(stats.teams[0]).toMatchObject({ statGames: 1, resultGames: 2 })
    expect(stats.teams[1]).toMatchObject({ statGames: 0, resultGames: 0 })
    expect(stats.total).toMatchObject({ statTeams: 1, statGames: 1, resultGames: 2 })
  })
})
