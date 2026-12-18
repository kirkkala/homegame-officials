import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"
import { forbiddenResponse, requireAuthUser } from "@/lib/auth-api"
import { getGames, getTeams } from "@/lib/db"
import { GET } from "./route"

vi.mock("@/lib/auth-api", () => ({
  requireAuthUser: vi.fn(),
  forbiddenResponse: vi.fn(() => NextResponse.json({ error: "Forbidden" }, { status: 403 })),
}))
vi.mock("@/lib/db", () => ({
  getTeams: vi.fn(),
  getGames: vi.fn(),
}))

const fakeRequest = {} as NextRequest

beforeEach(() => {
  vi.clearAllMocks()
})

describe("GET /api/admin-stats", () => {
  it("returns the auth response when unauthenticated", async () => {
    vi.mocked(requireAuthUser).mockResolvedValue({
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    } as never)

    const res = await GET(fakeRequest)
    expect(res.status).toBe(401)
    expect(getGames).not.toHaveBeenCalled()
  })

  it("returns 403 for a non-admin user", async () => {
    vi.mocked(requireAuthUser).mockResolvedValue({
      user: { id: "u-1", email: "e", isAdmin: false },
    } as never)

    const res = await GET(fakeRequest)
    expect(res.status).toBe(403)
    expect(forbiddenResponse).toHaveBeenCalled()
    expect(getGames).not.toHaveBeenCalled()
  })

  it("returns the statistics for an admin", async () => {
    vi.mocked(requireAuthUser).mockResolvedValue({
      user: { id: "u-admin", email: "e", isAdmin: true },
    } as never)
    vi.mocked(getTeams).mockResolvedValue([
      { id: "t1", name: "T14", shotClockEnabled: false },
    ] as never)
    vi.mocked(getGames).mockResolvedValue([])

    const res = await GET(fakeRequest)
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.total).toMatchObject({ teams: 1, games: 0 })
    expect(body.teams).toHaveLength(1)
  })
})
