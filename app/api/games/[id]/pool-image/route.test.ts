import type { NextRequest } from "next/server"
import { getGameById, getTeamById } from "@/lib/db"
import { renderPoolImage } from "@/lib/pool-image"
import { GET } from "./route"

vi.mock("@/lib/db", () => ({
  getGameById: vi.fn(),
  getTeamById: vi.fn(),
}))

vi.mock("@/lib/pool-image", () => ({
  renderPoolImage: vi.fn(async () => new Response("png")),
}))

const game = {
  id: "game-1",
  teamId: "team-1",
  divisionId: "II Div.",
  homeTeam: "Stadi",
  awayTeam: "KlaNMKY",
  isHomeGame: true,
  date: "2026-10-07",
  time: "18:30",
  location: "Halli 1",
  officials: { poytakirja: null, kello: null },
}
const team = { id: "team-1", name: "HNMKY U14 tytöt", shotClockEnabled: false }

const params = Promise.resolve({ id: "game-1" })
const request = (roles = "poytakirja,kello,hyokkaysaika") =>
  ({ nextUrl: new URL(`http://localhost/api/games/game-1/pool-image?r=${roles}`) }) as NextRequest

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(getGameById).mockResolvedValue(game as never)
  vi.mocked(getTeamById).mockResolvedValue(team as never)
})

describe("GET /api/games/[id]/pool-image", () => {
  it("returns 404 when the game is missing", async () => {
    vi.mocked(getGameById).mockResolvedValue(null)
    const res = await GET(request(), { params })
    expect(res.status).toBe(404)
  })

  it("renders the chosen roles in display order, shot clock only when used", async () => {
    await GET(request("hyokkaysaika,kello,poytakirja,foo"), { params })
    expect(renderPoolImage).toHaveBeenLastCalledWith(
      expect.objectContaining({ teamName: "HNMKY U14 tytöt", roles: ["poytakirja", "kello"] })
    )
    vi.mocked(getTeamById).mockResolvedValue({ ...team, shotClockEnabled: true } as never)
    await GET(request("hyokkaysaika,kello,poytakirja"), { params })
    expect(renderPoolImage).toHaveBeenLastCalledWith(
      expect.objectContaining({ roles: ["poytakirja", "kello", "hyokkaysaika"] })
    )
  })

  it("renders just the game info when no role is chosen", async () => {
    const res = await GET(request(""), { params })
    expect(res.status).toBe(200)
    expect(renderPoolImage).toHaveBeenLastCalledWith(expect.objectContaining({ roles: [] }))
  })
})
