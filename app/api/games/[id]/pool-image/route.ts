import { type NextRequest, NextResponse } from "next/server"
import { getGameById, getTeamById } from "@/lib/db"
import { renderPoolImage } from "@/lib/pool-image"
import { getRoles } from "@/lib/pool-request"

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const game = await getGameById(id)
    if (!game) {
      return NextResponse.json({ error: "Ottelua ei löytynyt" }, { status: 404 })
    }
    const team = await getTeamById(game.teamId)

    // Roles chosen in the dialog (?r=poytakirja,kello), kept in display order.
    // None means just the game info.
    const requested = request.nextUrl.searchParams.get("r")?.split(",") ?? []
    const roles = getRoles(!!team?.shotClockEnabled).filter((role) => requested.includes(role))

    return renderPoolImage({ game, teamName: team?.name, roles })
  } catch (error) {
    console.error("Failed to render pool image:", error)
    return NextResponse.json({ error: "Kuvan luonti epäonnistui" }, { status: 500 })
  }
}
