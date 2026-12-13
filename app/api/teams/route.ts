import { type NextRequest, NextResponse } from "next/server"
import { requireAuthUser } from "@/lib/auth-api"
import { addTeamManager, createTeam, getTeamBySlugOrId, getTeams } from "@/lib/db"
import { slugify } from "@/lib/utils"
import { createTeamSchema, validate } from "@/lib/validation"

export async function GET() {
  try {
    const teams = await getTeams()
    return NextResponse.json(teams)
  } catch (error) {
    console.error("Failed to get teams:", error)
    return NextResponse.json({ error: "Joukkueiden haku epäonnistui" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthUser(request)
    if ("response" in auth) return auth.response
    const { user } = auth

    const body = await request.json()
    const result = validate(createTeamSchema, body)

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 })
    }

    const { name } = result.data

    // The slug is generated from the name at creation, becomes the id and never changes
    const slug = slugify(name)
    if (!slug) {
      return NextResponse.json({ error: "Joukkueen nimi ei kelpaa" }, { status: 400 })
    }

    // Must not clash with another team's slug or id (old links resolve by id)
    const existingTeam = await getTeamBySlugOrId(slug)
    if (existingTeam) {
      return NextResponse.json(
        {
          error: `Joukkue tällä nimellä on jo olemassa (${existingTeam.name}). Lisää nimeen tarkenne, esim. Black.`,
        },
        { status: 409 }
      )
    }

    const newTeam = await createTeam({ id: slug, slug, name })
    await addTeamManager(newTeam.id, user.id)
    return NextResponse.json(newTeam)
  } catch (error) {
    console.error("Failed to create team:", error)
    return NextResponse.json({ error: "Joukkueen luonti epäonnistui" }, { status: 500 })
  }
}
