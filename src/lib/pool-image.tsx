import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { ImageResponse } from "next/og"
import { ROLE_LABELS, type Role } from "./pool-request"
import { formatDate } from "./utils"

// Small enough for a phone screen in a WhatsApp chat.
const WIDTH = 600
// Satori needs a fixed height, so estimate it from the content to avoid empty space.
const BASE_HEIGHT = 252
// "Toimitsijavuoro tarjolla:" heading, only when roles are shown.
const ROLES_HEADING_HEIGHT = 63
const ROLE_HEIGHT = 56
const TEAMS_LINE_HEIGHT = 28
const TEAMS_LINE_CHARS = 46
const TEAM_NAME_HEIGHT = 46

const imageHeight = (teamsLine: string, roleCount: number, hasTeamName: boolean) =>
  BASE_HEIGHT +
  (hasTeamName ? TEAM_NAME_HEIGHT : 0) +
  Math.ceil(teamsLine.length / TEAMS_LINE_CHARS) * TEAMS_LINE_HEIGHT +
  (roleCount > 0 ? ROLES_HEADING_HEIGHT + roleCount * ROLE_HEIGHT : 0)

let logoDataUrl: Promise<string> | null = null
const getLogo = () => {
  logoDataUrl ??= readFile(join(process.cwd(), "public/logo.png")).then(
    (data) => `data:image/png;base64,${data.toString("base64")}`
  )
  return logoDataUrl
}

type PoolImageGame = {
  divisionId: string
  homeTeam: string
  awayTeam: string
  date: string
  time: string
  location: string
}

/** Renders the "junior from pool" request image as a PNG response. */
export async function renderPoolImage({
  game,
  teamName,
  roles,
}: {
  game: PoolImageGame
  /** The app's team (e.g. age group), tells juniors which team the shift is for. */
  teamName?: string
  roles: Role[]
}) {
  const logo = await getLogo()
  const teamsLine = [game.divisionId, `${game.homeTeam} vs. ${game.awayTeam}`]
    .filter(Boolean)
    .join(" · ")
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        backgroundColor: "white",
        color: "#1a1a1a",
        padding: "36px 40px",
        fontSize: 26,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 24, flexShrink: 0 }}>
        {/* biome-ignore lint/performance/noImgElement: rendered to PNG by ImageResponse, not the DOM */}
        <img src={logo} width={90} height={80} alt="" />
        <div style={{ display: "flex", flexDirection: "column", gap: 4, flexShrink: 1 }}>
          <div style={{ fontSize: 34 }}>
            {formatDate(game.date, { format: "weekday" }).split(" ")[0]}
          </div>
          <div style={{ fontSize: 34, fontWeight: 700 }}>
            {`${formatDate(game.date)} klo ${game.time}`}
          </div>
          {game.location && <div style={{ color: "#555" }}>{game.location}</div>}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 8,
          marginTop: 28,
          paddingTop: 20,
          borderTop: "2px solid #eee",
          flexShrink: 0,
        }}
      >
        {teamName && <div style={{ fontSize: 28 }}>{teamName}</div>}
        <div style={{ fontSize: 22, color: "#555" }}>{teamsLine}</div>
      </div>

      {roles.length > 0 && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginTop: 32,
            gap: 10,
          }}
        >
          <div style={{ color: "#555" }}>
            {roles.length > 1 ? "Toimitsijavuorot:" : "Toimitsijavuoro:"}
          </div>
          {roles.map((role) => (
            <div key={role} style={{ fontSize: 36, fontWeight: 700 }}>
              {ROLE_LABELS[role]}
            </div>
          ))}
        </div>
      )}
    </div>,
    {
      width: WIDTH,
      height: imageHeight(teamsLine, roles.length, !!teamName),
      headers: { "Cache-Control": "public, max-age=0, s-maxage=60" },
    }
  )
}
