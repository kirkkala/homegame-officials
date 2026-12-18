import type { NextRequest } from "next/server"
import { requireTeamManager } from "@/lib/auth-api"
import { deleteGamesByTeam } from "@/lib/db"
import { DELETE } from "./route"

vi.mock("@/lib/auth-api", () => ({ requireAuthUser: vi.fn(), requireTeamManager: vi.fn() }))
vi.mock("@/lib/db", () => ({
  createGames: vi.fn(),
  deleteAllGames: vi.fn(),
  deleteGamesByTeam: vi.fn(),
  getGames: vi.fn(),
}))

const deleteRequest = (query: string) =>
  ({ nextUrl: { searchParams: new URLSearchParams(query) } }) as unknown as NextRequest

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(requireTeamManager).mockResolvedValue({ user: { id: "u-1" } } as never)
})

describe("DELETE /api/games", () => {
  it("deletes only the given half season of the team", async () => {
    const res = await DELETE(deleteRequest("teamId=team-1&halfSeason=2026-2"))

    expect(res.status).toBe(200)
    expect(deleteGamesByTeam).toHaveBeenCalledWith("team-1", "2026-2")
  })

  it("deletes all games of the team without a half season", async () => {
    const res = await DELETE(deleteRequest("teamId=team-1"))

    expect(res.status).toBe(200)
    expect(deleteGamesByTeam).toHaveBeenCalledWith("team-1", undefined)
  })

  it("rejects an invalid half season without deleting anything", async () => {
    const res = await DELETE(deleteRequest("teamId=team-1&halfSeason=2026"))

    expect(res.status).toBe(400)
    expect(deleteGamesByTeam).not.toHaveBeenCalled()
  })
})
