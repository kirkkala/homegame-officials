/// <reference types="@testing-library/jest-dom/vitest" />

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { GamesList } from "@/components/games-list"
import * as storage from "@/lib/storage"

const mockUseTeam = vi.fn()

vi.mock("@/components/team-context", () => ({
  useTeam: () => mockUseTeam(),
}))

vi.mock("@/components/game-card", () => ({
  GameCard: ({ game }: { game: { id: string; homeTeam: string } }) => (
    <div data-testid={`game-card-${game.id}`}>{game.homeTeam}</div>
  ),
}))

const mockStatisticsDialog = vi.fn()

vi.mock("@/components/statistics-dialog", () => ({
  StatisticsDialog: (props: { games: { id: string }[] }) => {
    mockStatisticsDialog(props)
    return null
  },
}))

vi.mock("@/components/first-aid-bags-summary", () => ({
  FirstAidBagsSummary: () => <div data-testid="first-aid-summary-mock">First aid summary</div>,
}))

vi.mock("@/lib/storage", () => ({
  getGames: vi.fn(),
  getPlayers: vi.fn(),
}))

const futureGame = {
  id: "g1",
  teamId: "team-1",
  divisionId: "I",
  homeTeam: "Home",
  awayTeam: "Away",
  isHomeGame: true,
  date: "2099-06-01",
  time: "18:00",
  location: "Hall",
  officials: { poytakirja: null, kello: null },
  createdAt: "2025-01-01",
}

const futureAwayGame = {
  ...futureGame,
  id: "g-away",
  homeTeam: "Away Team",
  awayTeam: "Home",
  isHomeGame: false,
}

const baseTeamContext = {
  selectedTeam: { id: "team-1", name: "Test Team", createdAt: "2025-01-01" },
  isLoading: false,
}

const renderGamesList = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <GamesList />
    </QueryClientProvider>
  )
}

describe("GamesList", () => {
  beforeEach(() => {
    mockUseTeam.mockReturnValue(baseTeamContext)
    ;(storage.getGames as ReturnType<typeof vi.fn>).mockResolvedValue([futureGame])
    ;(storage.getPlayers as ReturnType<typeof vi.fn>).mockResolvedValue([])
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it("renders nothing when no team selected", () => {
    mockUseTeam.mockReturnValue({ ...baseTeamContext, selectedTeam: null })

    const { container } = renderGamesList()

    expect(container.firstChild).toBeNull()
  })

  it("shows spinner while loading games", () => {
    mockUseTeam.mockReturnValue({ ...baseTeamContext, isLoading: true })

    renderGamesList()

    expect(document.querySelector(".MuiCircularProgress-root")).toBeInTheDocument()
  })

  it("renders team name and game cards when games exist", async () => {
    renderGamesList()

    await waitFor(() => {
      expect(screen.getByText("Test Team")).toBeInTheDocument()
    })
    expect(await screen.findByTestId("game-card-g1")).toBeInTheDocument()
  })

  it("does not render first aid summary mock when feature disabled", async () => {
    renderGamesList()

    await waitFor(() => {
      expect(screen.getByTestId("game-card-g1")).toBeInTheDocument()
    })
    expect(screen.queryByTestId("first-aid-summary-mock")).not.toBeInTheDocument()
  })

  it("shows only upcoming games by default and no switch without past games", async () => {
    renderGamesList()

    expect(await screen.findByTestId("game-card-g1")).toBeInTheDocument()
    expect(screen.queryByRole("switch", { name: "Näytä pelatut pelit" })).not.toBeInTheDocument()
  })

  it("browses past games one month at a time, latest month first", async () => {
    ;(storage.getGames as ReturnType<typeof vi.fn>).mockResolvedValue([
      futureGame,
      { ...futureGame, id: "g-oct", date: "2020-10-17" },
      { ...futureGame, id: "g-nov", date: "2020-11-07" },
    ])

    renderGamesList()

    expect(await screen.findByTestId("game-card-g1")).toBeInTheDocument()
    expect(screen.queryByTestId("game-card-g-nov")).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("switch", { name: "Näytä pelatut pelit" }))

    expect(screen.getByTestId("game-card-g-nov")).toBeInTheDocument()
    expect(screen.queryByTestId("game-card-g-oct")).not.toBeInTheDocument()
    expect(screen.queryByTestId("game-card-g1")).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Loka 2020" }))

    expect(screen.getByTestId("game-card-g-oct")).toBeInTheDocument()
    expect(screen.queryByTestId("game-card-g-nov")).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Koko kausi" }))

    expect(screen.getByTestId("game-card-g-oct")).toBeInTheDocument()
    expect(screen.getByTestId("game-card-g-nov")).toBeInTheDocument()
    expect(screen.queryByTestId("game-card-g1")).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("switch", { name: "Näytä pelatut pelit" }))

    expect(screen.getByTestId("game-card-g1")).toBeInTheDocument()
    expect(screen.queryByTestId("game-card-g-oct")).not.toBeInTheDocument()
  })

  it("browses past games one half season at a time, latest first", async () => {
    ;(storage.getGames as ReturnType<typeof vi.fn>).mockResolvedValue([
      futureGame,
      { ...futureGame, id: "g-old", date: "2020-03-14" },
      { ...futureGame, id: "g-new", date: "2020-10-17" },
    ])

    renderGamesList()

    fireEvent.click(await screen.findByRole("switch", { name: "Näytä pelatut pelit" }))

    expect(screen.getByTestId("game-card-g-new")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Maalis 2020" })).not.toBeInTheDocument()

    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Kausi" }))
    fireEvent.click(screen.getByRole("option", { name: "Kevät 2020" }))

    expect(screen.getByTestId("game-card-g-old")).toBeInTheDocument()
    expect(screen.queryByTestId("game-card-g-new")).not.toBeInTheDocument()
  })

  it("shows the season select even when past games are from a single half season", async () => {
    ;(storage.getGames as ReturnType<typeof vi.fn>).mockResolvedValue([
      futureGame,
      { ...futureGame, id: "g-oct", date: "2020-10-17" },
    ])

    renderGamesList()

    fireEvent.click(await screen.findByRole("switch", { name: "Näytä pelatut pelit" }))

    expect(screen.getByRole("combobox", { name: "Kausi" })).toHaveTextContent("Syksy 2020")
  })

  it("counts shift statistics from the ongoing season only", async () => {
    const today = new Date().toISOString().slice(0, 10)
    ;(storage.getGames as ReturnType<typeof vi.fn>).mockResolvedValue([
      { ...futureGame, id: "g-today", date: today },
      { ...futureGame, id: "g-old", date: "2020-10-17" },
    ])

    renderGamesList()

    await screen.findByTestId("game-card-g-today")
    expect(mockStatisticsDialog).toHaveBeenLastCalledWith(
      expect.objectContaining({ games: [expect.objectContaining({ id: "g-today" })] })
    )
  })

  it("lists home and away games without a home-only filter", async () => {
    ;(storage.getGames as ReturnType<typeof vi.fn>).mockResolvedValue([futureGame, futureAwayGame])

    renderGamesList()

    expect(await screen.findByTestId("game-card-g1")).toBeInTheDocument()
    expect(screen.getByTestId("game-card-g-away")).toBeInTheDocument()
    expect(screen.queryByText("Näytä vain kotipelit")).not.toBeInTheDocument()
  })

  it("renders first aid summary mock when firstAidBagsEnabled", async () => {
    mockUseTeam.mockReturnValue({
      ...baseTeamContext,
      selectedTeam: {
        ...baseTeamContext.selectedTeam,
        firstAidBagsEnabled: true,
      },
    })

    renderGamesList()

    expect(await screen.findByTestId("first-aid-summary-mock")).toBeInTheDocument()
  })
})
