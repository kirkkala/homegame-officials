/// <reference types="@testing-library/jest-dom/vitest" />

import { act, render, screen, waitFor } from "@testing-library/react"
import { TeamProvider, useTeam } from "@/components/team-context"
import * as storage from "@/lib/storage"

const TEAM_2014 = {
  id: "hnmky-stadi-2014-tytot",
  slug: "tytot-2014-stadi",
  name: "Tytöt 2014 Stadi",
}
const TEAM_2017 = {
  id: "hnmky-stadi-tytot-2017",
  slug: "tytot-2017-stadi",
  name: "Tytöt 2017 Stadi",
}

// Mutable stand-ins for the URL, the session and localStorage
let searchParams = new URLSearchParams()
let session = { user: { email: "test@example.com" } }
let storedTeamId: string | null = null
const router = { replace: vi.fn() }

vi.mock("next/navigation", () => ({
  useSearchParams: () => searchParams,
  useRouter: () => router,
  usePathname: () => "/",
}))

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: session, status: "authenticated" }),
}))

vi.mock("@/lib/storage", () => ({
  createTeam: vi.fn(),
  deleteTeam: vi.fn(),
  getManagedTeams: vi.fn(),
  getTeams: vi.fn(),
  getSelectedTeamId: () => storedTeamId,
  setSelectedTeamId: (teamId: string | null) => {
    storedTeamId = teamId
  },
}))

function SelectedTeamName() {
  const { selectedTeam } = useTeam()
  return <div data-testid="selected-team">{selectedTeam?.name ?? "none"}</div>
}

// A new element every time, otherwise React skips the re-render
const tree = () => (
  <TeamProvider>
    <SelectedTeamName />
  </TeamProvider>
)

describe("TeamProvider", () => {
  beforeEach(() => {
    searchParams = new URLSearchParams("team=tytot-2014-stadi")
    session = { user: { email: "test@example.com" } }
    storedTeamId = null
    vi.clearAllMocks()
    vi.mocked(storage.getTeams).mockResolvedValue([TEAM_2014, TEAM_2017] as never)
  })

  it("keeps this tab's team when the URL loses ?team= and another tab has stored a different team", async () => {
    const { rerender } = render(tree())
    await screen.findByText("Tytöt 2014 Stadi")

    // Another tab stores its team, then this tab follows a link to "/"
    storedTeamId = TEAM_2017.id
    searchParams = new URLSearchParams()
    rerender(tree())

    await waitFor(() => expect(router.replace).toHaveBeenCalled())
    expect(screen.getByTestId("selected-team")).toHaveTextContent("Tytöt 2014 Stadi")
    expect(router.replace).toHaveBeenLastCalledWith("/?team=tytot-2014-stadi", { scroll: false })
  })

  it("uses the stored team on a fresh visit without ?team=", async () => {
    storedTeamId = TEAM_2017.id
    searchParams = new URLSearchParams()

    render(tree())

    expect(await screen.findByText("Tytöt 2017 Stadi")).toBeInTheDocument()
  })

  it("does not overwrite the team stored by another tab when the session refreshes", async () => {
    const { rerender } = render(tree())
    await screen.findByText("Tytöt 2014 Stadi")
    expect(storedTeamId).toBe(TEAM_2014.id)

    storedTeamId = TEAM_2017.id
    session = { user: { email: "test@example.com" } }
    rerender(tree())

    await waitFor(() => expect(storage.getTeams).toHaveBeenCalledTimes(2))
    await act(async () => {})
    expect(storedTeamId).toBe(TEAM_2017.id)
    expect(screen.getByTestId("selected-team")).toHaveTextContent("Tytöt 2014 Stadi")
  })

  it("ignores a superseded load that finishes late", async () => {
    let finishSlowLoad: (teams: unknown) => void = () => {}
    vi.mocked(storage.getTeams).mockReturnValueOnce(
      new Promise((resolve) => {
        finishSlowLoad = resolve
      }) as never
    )
    searchParams = new URLSearchParams("team=tytot-2017-stadi")
    const { rerender } = render(tree())

    // The team changes while the first load is still on its way
    searchParams = new URLSearchParams("team=tytot-2014-stadi")
    rerender(tree())
    await screen.findByText("Tytöt 2014 Stadi")

    await act(async () => finishSlowLoad([TEAM_2014, TEAM_2017]))

    expect(screen.getByTestId("selected-team")).toHaveTextContent("Tytöt 2014 Stadi")
    expect(storedTeamId).toBe(TEAM_2014.id)
  })
})
