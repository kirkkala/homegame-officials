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

const pool = { playerName: "Aino", handledBy: "pool", confirmedBy: null }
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
  officials: { poytakirja: pool, kello: null },
}
const team = { id: "team-1", name: "HNMKY U14 tytöt", shotClockEnabled: false }

const params = Promise.resolve({ id: "game-1" })
const request = () => ({}) as NextRequest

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

  it("includes the shot clock only when the team uses it", async () => {
    const officials = { poytakirja: pool, kello: null, hyokkaysaika: pool }
    vi.mocked(getGameById).mockResolvedValue({ ...game, officials } as never)
    await GET(request(), { params })
    expect(renderPoolImage).toHaveBeenLastCalledWith(
      expect.objectContaining({ roles: ["poytakirja"] })
    )
    vi.mocked(getTeamById).mockResolvedValue({ ...team, shotClockEnabled: true } as never)
    await GET(request(), { params })
    expect(renderPoolImage).toHaveBeenLastCalledWith(
      expect.objectContaining({ roles: ["poytakirja", "hyokkaysaika"] })
    )
  })

  it("returns 404 when there are no open pool shifts", async () => {
    vi.mocked(getGameById).mockResolvedValue({
      ...game,
      officials: { poytakirja: { ...pool, confirmedBy: "Eero" }, kello: null },
    } as never)
    const res = await GET(request(), { params })
    expect(res.status).toBe(404)
  })

  it("renders the image with the team name and open roles", async () => {
    const res = await GET(request(), { params })
    expect(res.status).toBe(200)
    expect(renderPoolImage).toHaveBeenCalledWith(
      expect.objectContaining({ teamName: "HNMKY U14 tytöt", roles: ["poytakirja"] })
    )
  })
})
