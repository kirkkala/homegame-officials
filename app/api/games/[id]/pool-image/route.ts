import { type NextRequest, NextResponse } from "next/server"
import { getGameById, getTeamById } from "@/lib/db"
import { renderPoolImage } from "@/lib/pool-image"
import { getOpenPoolRoles } from "@/lib/pool-request"

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const game = await getGameById(id)
    if (!game) {
      return NextResponse.json({ error: "Ottelua ei löytynyt" }, { status: 404 })
    }
    const team = await getTeamById(game.teamId)

    const roles = getOpenPoolRoles(game.officials, !!team?.shotClockEnabled)
    if (roles.length === 0) {
      return NextResponse.json({ error: "Ei avoimia poolivuoroja" }, { status: 404 })
    }

    return renderPoolImage({ game, teamName: team?.name, roles })
  } catch (error) {
    console.error("Failed to render pool image:", error)
    return NextResponse.json({ error: "Kuvan luonti epäonnistui" }, { status: 500 })
  }
}
