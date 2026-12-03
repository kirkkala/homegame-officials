/// <reference types="@testing-library/jest-dom/vitest" />

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { GameCard } from "@/components/game-card"

const mockGetPlayers = vi.fn()
const mockUpdateOfficial = vi.fn()

vi.mock("@/lib/storage", () => ({
  getPlayers: (...args: unknown[]) => mockGetPlayers(...args),
  updateOfficial: (...args: unknown[]) => mockUpdateOfficial(...args),
}))

const baseGame = {
  id: "game-1",
  teamId: "team-1",
  divisionId: "II Div.",
  homeTeam: "HNMKY Stadi 2014",
  awayTeam: "KlaNMKY",
  isHomeGame: true,
  date: "2025-01-30",
  time: "18:30",
  location: "Halli 1",
  officials: {
    poytakirja: null,
    kello: null,
  },
  createdAt: "2025-01-01T00:00:00Z",
}

const renderGameCard = (
  gameOverride = {},
  props: { showShotClock?: boolean; isPast?: boolean } = {}
) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <GameCard game={{ ...baseGame, ...gameOverride }} {...props} />
    </QueryClientProvider>
  )
}

const openPoytakirjaMenu = async (user: ReturnType<typeof userEvent.setup>) => {
  const button = screen.getByTestId("official-button-poytakirja")
  await user.click(button)
}

describe("GameCard", () => {
  beforeEach(() => {
    mockGetPlayers.mockResolvedValue([
      { id: "p1", teamId: "team-1", name: "Matti Meikäläinen", createdAt: "2025-01-01" },
      { id: "p2", teamId: "team-1", name: "Teppo Testaaja", createdAt: "2025-01-02" },
    ])
    mockUpdateOfficial.mockResolvedValue(baseGame)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it("shows player list when selector opens", async () => {
    const user = userEvent.setup()
    renderGameCard()

    await openPoytakirjaMenu(user)

    expect(await screen.findByTestId("official-player-p1")).toBeInTheDocument()
    expect(screen.getByTestId("official-player-p2")).toBeInTheDocument()
  })

  it("links to the rebound page with a Tilastot text link", () => {
    renderGameCard()

    const link = screen.getByTestId("game-link-game-1")
    expect(link).toHaveAttribute("href", "/ottelu/game-1?team=team-1")
    expect(link).toHaveTextContent("Tilastot")
    expect(link).toHaveAccessibleName("Tilastot")
    expect(screen.getByTestId("official-button-poytakirja")).toBeInTheDocument()
  })

  it("shows the final score on the listing when a result is saved", () => {
    renderGameCard({ result: { home: 64, away: 58 } })
    expect(screen.getByTestId("game-score-game-1")).toHaveTextContent("64–58")
  })

  it("marks the link when rebound stats exist, without a count or counter name", () => {
    renderGameCard({
      rebounds: {
        counterName: "Timo",
        homeOff: 1,
        homeDef: 0,
        awayOff: 0,
        awayDef: 0,
        updatedAt: "2026-10-09T05:16:00.000Z",
        counting: false,
        isCounter: false,
        trackBaskets: false,
      },
    })

    const link = screen.getByTestId("game-link-game-1")
    expect(link).toHaveTextContent("Tilastot")
    expect(link).toHaveAccessibleName("Tilastot kirjattu")
    expect(link).not.toHaveTextContent("1")
    expect(screen.queryByText("Timo")).not.toBeInTheDocument()
  })

  it("renders all three official role buttons when the shot clock is enabled", () => {
    renderGameCard({}, { showShotClock: true })

    expect(screen.getByTestId("official-button-poytakirja")).toBeInTheDocument()
    expect(screen.getByTestId("official-button-kello")).toBeInTheDocument()
    expect(screen.getByTestId("official-button-hyokkaysaika")).toBeInTheDocument()
  })

  it("hides the shot clock button when the setting is disabled (default)", () => {
    renderGameCard()

    expect(screen.getByTestId("official-button-poytakirja")).toBeInTheDocument()
    expect(screen.getByTestId("official-button-kello")).toBeInTheDocument()
    expect(screen.queryByTestId("official-button-hyokkaysaika")).not.toBeInTheDocument()
  })

  it("assigns a player to the hyokkaysaika (24s) role", async () => {
    const user = userEvent.setup()
    renderGameCard({}, { showShotClock: true })

    await user.click(screen.getByTestId("official-button-hyokkaysaika"))

    const playerItem = await screen.findByTestId("official-player-p1")
    await user.click(playerItem)

    expect(mockUpdateOfficial).toHaveBeenCalledWith("game-1", "team-1", "hyokkaysaika", {
      playerName: "Matti Meikäläinen",
      handledBy: null,
      confirmedBy: null,
    })
  })

  it("shows the game name in the selection dialog", async () => {
    const user = userEvent.setup()
    renderGameCard()

    await openPoytakirjaMenu(user)

    expect(await screen.findByText("HNMKY Stadi 2014 vs. KlaNMKY")).toBeInTheDocument()
  })

  it("filters the player list via the search field", async () => {
    const user = userEvent.setup()
    renderGameCard()

    await openPoytakirjaMenu(user)
    expect(await screen.findByTestId("official-player-p1")).toBeInTheDocument()
    expect(screen.getByTestId("official-player-p2")).toBeInTheDocument()

    await user.type(screen.getByTestId("official-player-search"), "teppo")

    expect(screen.queryByTestId("official-player-p1")).not.toBeInTheDocument()
    expect(screen.getByTestId("official-player-p2")).toBeInTheDocument()
  })

  it("shows a no-results message when the search matches nothing", async () => {
    const user = userEvent.setup()
    renderGameCard()

    await openPoytakirjaMenu(user)
    await screen.findByTestId("official-player-p1")

    await user.type(screen.getByTestId("official-player-search"), "zzz")

    expect(screen.queryByTestId("official-player-p1")).not.toBeInTheDocument()
    expect(screen.getByText("Ei hakua vastaavia pelaajia")).toBeInTheDocument()
  })

  it("selecting a player updates the assignment", async () => {
    const user = userEvent.setup()
    renderGameCard()

    await openPoytakirjaMenu(user)

    const playerItem = await screen.findByTestId("official-player-p1")
    await user.click(playerItem)

    expect(mockUpdateOfficial).toHaveBeenCalledWith("game-1", "team-1", "poytakirja", {
      playerName: "Matti Meikäläinen",
      handledBy: null,
      confirmedBy: null,
    })
  })

  it("opens guardian confirmation dialog from menu", async () => {
    const user = userEvent.setup()
    renderGameCard({
      officials: {
        poytakirja: { playerName: "Matti Meikäläinen", handledBy: null, confirmedBy: null },
        kello: null,
      },
    })

    await openPoytakirjaMenu(user)

    const guardianOption = await screen.findByTestId("official-confirm-guardian")
    await user.click(guardianOption)

    expect(await screen.findByTestId("official-confirm-input")).toBeInTheDocument()
    expect(screen.getByTestId("official-confirm-submit")).toBeDisabled()
  })

  it("submits guardian confirmation with required name", async () => {
    const user = userEvent.setup()
    renderGameCard({
      officials: {
        poytakirja: { playerName: "Matti Meikäläinen", handledBy: null, confirmedBy: null },
        kello: null,
      },
    })

    await openPoytakirjaMenu(user)

    const guardianOption = await screen.findByTestId("official-confirm-guardian")
    await user.click(guardianOption)

    const nameInput = await screen.findByTestId("official-confirm-input")
    await user.type(nameInput, "Eeva Example")

    const confirmButton = screen.getByTestId("official-confirm-submit")
    expect(confirmButton).toBeEnabled()
    await user.click(confirmButton)

    expect(mockUpdateOfficial).toHaveBeenCalledWith("game-1", "team-1", "poytakirja", {
      playerName: "Matti Meikäläinen",
      handledBy: "guardian",
      confirmedBy: "Eeva Example",
    })
  })

  it("submits a free pool shift without a name", async () => {
    const user = userEvent.setup()
    renderGameCard({
      officials: {
        poytakirja: { playerName: "Matti Meikäläinen", handledBy: null, confirmedBy: null },
        kello: null,
      },
    })

    await openPoytakirjaMenu(user)

    const poolOption = await screen.findByTestId("official-confirm-pool")
    await user.click(poolOption)

    const confirmButton = screen.getByTestId("official-confirm-submit")
    expect(confirmButton).toBeEnabled()
    await user.click(confirmButton)

    expect(mockUpdateOfficial).toHaveBeenCalledWith("game-1", "team-1", "poytakirja", {
      playerName: "Matti Meikäläinen",
      handledBy: "pool",
      confirmedBy: null,
      poolTaken: false,
    })
  })

  it("marks a free pool shift taken without a name", async () => {
    const user = userEvent.setup()
    const free = { playerName: "Matti Meikäläinen", handledBy: "pool", confirmedBy: null }
    renderGameCard({ officials: { poytakirja: free, kello: null } })

    expect(screen.getByText("Poolista")).toBeInTheDocument()
    await openPoytakirjaMenu(user)
    expect(screen.queryByTestId("official-confirm-input")).not.toBeInTheDocument()
    await user.click(screen.getByRole("checkbox", { name: /Tekijä vahvistettu/ }))
    expect(screen.getByTestId("official-confirm-input")).toBeInTheDocument()
    await user.click(screen.getByTestId("official-confirm-submit"))

    expect(mockUpdateOfficial).toHaveBeenCalledWith("game-1", "team-1", "poytakirja", {
      ...free,
      poolTaken: true,
    })
  })

  it("goes from a free pool shift dialog to the menu to switch to a guardian", async () => {
    const user = userEvent.setup()
    renderGameCard({
      officials: {
        poytakirja: { playerName: "Matti Meikäläinen", handledBy: "pool", confirmedBy: null },
        kello: null,
      },
    })

    await openPoytakirjaMenu(user)
    expect(screen.getByRole("checkbox", { name: /Tekijä vahvistettu/ })).toBeInTheDocument()
    await user.click(screen.getByTestId("official-more-options"))
    expect(await screen.findByTestId("official-pool-to-guardian")).toBeInTheDocument()
  })

  it("returns a taken pool shift to free", async () => {
    const user = userEvent.setup()
    renderGameCard({
      officials: {
        poytakirja: {
          playerName: "Matti Meikäläinen",
          handledBy: "pool",
          confirmedBy: "Teppo",
          poolTaken: true,
        },
        kello: null,
      },
    })

    expect(screen.getByTestId("official-button-poytakirja")).toHaveClass("MuiButton-colorSuccess")
    await openPoytakirjaMenu(user)
    await user.click(await screen.findByTestId("official-edit-pool"))
    const found = screen.getByRole("checkbox", { name: /Tekijä vahvistettu/ })
    expect(found).toBeChecked()
    await user.click(found)
    await user.click(screen.getByTestId("official-confirm-submit"))

    expect(mockUpdateOfficial).toHaveBeenCalledWith("game-1", "team-1", "poytakirja", {
      playerName: "Matti Meikäläinen",
      handledBy: "pool",
      confirmedBy: null,
      poolTaken: false,
    })
  })

  it("switches a pool shift to a guardian", async () => {
    const user = userEvent.setup()
    renderGameCard({
      officials: {
        poytakirja: {
          playerName: "Matti Meikäläinen",
          handledBy: "pool",
          confirmedBy: null,
          poolTaken: true,
        },
        kello: null,
      },
    })

    await openPoytakirjaMenu(user)
    await user.click(await screen.findByTestId("official-pool-to-guardian"))
    const input = await screen.findByTestId("official-confirm-input")
    expect(input).toHaveValue("")
    await user.type(input, "Maija Meikäläinen")
    await user.click(screen.getByTestId("official-confirm-submit"))

    expect(mockUpdateOfficial).toHaveBeenCalledWith("game-1", "team-1", "poytakirja", {
      playerName: "Matti Meikäläinen",
      handledBy: "guardian",
      confirmedBy: "Maija Meikäläinen",
    })
  })

  it("prefills guardian edit dialog with existing name", async () => {
    const user = userEvent.setup()
    renderGameCard({
      officials: {
        poytakirja: {
          playerName: "Matti Meikäläinen",
          handledBy: "guardian",
          confirmedBy: "Eeva Example",
        },
        kello: null,
      },
    })

    await openPoytakirjaMenu(user)

    const editOption = await screen.findByTestId("official-edit-guardian")
    await user.click(editOption)

    const nameInput = await screen.findByTestId("official-confirm-input")
    expect(nameInput).toHaveValue("Eeva Example")
  })

  it("shows the name field for a pool shift only once found is checked", async () => {
    const user = userEvent.setup()
    renderGameCard({
      officials: {
        poytakirja: {
          playerName: "Matti Meikäläinen",
          handledBy: "pool",
          confirmedBy: null,
        },
        kello: null,
      },
    })

    await openPoytakirjaMenu(user)

    expect(screen.queryByTestId("official-confirm-input")).not.toBeInTheDocument()
    await user.click(screen.getByRole("checkbox", { name: /Tekijä vahvistettu/ }))
    expect(await screen.findByTestId("official-confirm-input")).toBeInTheDocument()
    expect(screen.getByTestId("official-confirm-submit")).toBeEnabled()
  })

  it("shows pool edit label when name exists", async () => {
    const user = userEvent.setup()
    renderGameCard({
      officials: {
        poytakirja: {
          playerName: "Matti Meikäläinen",
          handledBy: "pool",
          confirmedBy: "Teppo Testaaja",
        },
        kello: null,
      },
    })

    await openPoytakirjaMenu(user)

    const editOption = await screen.findByTestId("official-edit-pool")
    await user.click(editOption)

    const nameInput = await screen.findByTestId("official-confirm-input")
    expect(nameInput).toHaveValue("Teppo Testaaja")
  })

  it("keeps a pool shift amber until the junior is named", () => {
    const pool = { playerName: "Matti Meikäläinen", handledBy: "pool", confirmedBy: null }
    const { unmount } = renderGameCard({ officials: { poytakirja: pool, kello: null } })
    expect(screen.getByTestId("official-button-poytakirja")).toHaveClass("MuiButton-colorWarning")
    unmount()

    renderGameCard({ officials: { poytakirja: { ...pool, confirmedBy: "Teppo" }, kello: null } })
    expect(screen.getByTestId("official-button-poytakirja")).toHaveClass("MuiButton-colorSuccess")
  })

  describe("pool request", () => {
    const openPool = { playerName: "Matti Meikäläinen", handledBy: "pool", confirmedBy: null }

    it("shows the button for upcoming home games, even without pool shifts", () => {
      renderGameCard({ date: "2099-01-01" })
      expect(screen.getByTestId("pool-request-button")).toBeInTheDocument()
    })

    it("hides the button for away games", () => {
      renderGameCard({ date: "2099-01-01", isHomeGame: false })
      expect(screen.queryByTestId("pool-request-button")).not.toBeInTheDocument()
    })

    it("opens the image dialog from the pool shift dialog", async () => {
      const user = userEvent.setup()
      renderGameCard({ date: "2099-01-01", officials: { poytakirja: openPool, kello: null } })
      await openPoytakirjaMenu(user)
      await user.click(screen.getByTestId("official-ask-pool"))
      expect(await screen.findByRole("checkbox", { name: "Pöytäkirja" })).toBeChecked()
      expect(screen.getByRole("checkbox", { name: "Kello" })).not.toBeChecked()

      // Closing the image dialog returns to the pool shift dialog.
      await user.click(screen.getByRole("button", { name: "Sulje" }))
      await waitFor(() =>
        expect(screen.queryByRole("checkbox", { name: "Kello" })).not.toBeInTheDocument()
      )
      expect(screen.getByRole("checkbox", { name: /Tekijä vahvistettu/ })).toBeInTheDocument()
    })

    it("hides the button for past games", () => {
      renderGameCard(
        { date: "2000-01-01", officials: { poytakirja: openPool, kello: null } },
        { isPast: true }
      )
      expect(screen.queryByTestId("pool-request-button")).not.toBeInTheDocument()
    })

    it("preselects the free pool shifts in the dialog", async () => {
      const user = userEvent.setup()
      renderGameCard({
        date: "2099-01-01",
        officials: { poytakirja: openPool, kello: { ...openPool, confirmedBy: "Teppo" } },
      })
      await user.click(screen.getByTestId("pool-request-button"))
      const esco = await screen.findByRole("checkbox", { name: /Pöytäkirja/ })
      expect(esco).toBeChecked()
      expect(screen.getByRole("checkbox", { name: /Kello/ })).not.toBeChecked()
      expect(screen.queryByRole("checkbox", { name: /Hyökkäysaika/ })).not.toBeInTheDocument()

      await user.click(esco)
      expect(esco).not.toBeChecked()
    })
  })
})
