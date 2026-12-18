import { type NextRequest, NextResponse } from "next/server"
import { computeAdminStats } from "@/lib/admin-stats"
import { forbiddenResponse, requireAuthUser } from "@/lib/auth-api"
import { getGames, getTeams } from "@/lib/db"

export async function GET(request: NextRequest) {
  const auth = await requireAuthUser(request)
  if ("response" in auth) return auth.response
  if (!auth.user.isAdmin) return forbiddenResponse()

  const [teams, games] = await Promise.all([getTeams(), getGames()])
  return NextResponse.json(computeAdminStats(teams, games))
}
