/// <reference types="@testing-library/jest-dom/vitest" />

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { TeamSelector } from "@/components/team-selector"

const mockUseTeam = vi.fn()
const mockUseSession = vi.fn()

vi.mock("@/components/team-context", () => ({
  useTeam: () => mockUseTeam(),
}))

vi.mock("next-auth/react", () => ({
  useSession: () => mockUseSession(),
}))

const baseTeamContext = {
  teams: [
    { id: "team-1", name: "HNMKY T14 Stadi", createdAt: "2025-01-01" },
    { id: "team-2", name: "HNMKY T13", createdAt: "2025-01-02" },
  ],
  selectedTeam: { id: "team-1", name: "HNMKY T14 Stadi", createdAt: "2025-01-01" },
  isLoading: false,
  selectTeam: vi.fn(),
  createTeam: vi.fn(),
  deleteTeam: vi.fn(),
  refreshTeams: vi.fn(),
}

const renderTeamSelector = (props?: React.ComponentProps<typeof TeamSelector>) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <TeamSelector {...props} />
    </QueryClientProvider>
  )
}

describe("TeamSelector", () => {
  beforeEach(() => {
    mockUseSession.mockReturnValue({ data: { user: { name: "Test User" } } })
    mockUseTeam.mockReturnValue(baseTeamContext)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it("renders nothing while loading", () => {
    mockUseTeam.mockReturnValue({ ...baseTeamContext, isLoading: true })
    renderTeamSelector()

    expect(screen.queryByTestId("team-select")).not.toBeInTheDocument()
    expect(screen.queryByTestId("team-create-button")).not.toBeInTheDocument()
  })

  it("renders team list and selected value", async () => {
    renderTeamSelector()

    const select = screen.getByTestId("team-select")
    const combobox = within(select).getByRole("combobox")
    fireEvent.mouseDown(combobox)

    expect(await screen.findByTestId("team-option-team-1")).toBeInTheDocument()
    expect(screen.getByTestId("team-option-team-2")).toBeInTheDocument()
  })

  it("updates selection when choosing a team", async () => {
    const user = userEvent.setup()
    renderTeamSelector()

    const select = screen.getByTestId("team-select")
    const combobox = within(select).getByRole("combobox")
    fireEvent.mouseDown(combobox)

    const teamOption = await screen.findByTestId("team-option-team-2")
    await user.click(teamOption)

    expect(baseTeamContext.selectTeam).toHaveBeenCalledWith("team-2")
  })

  it("opens create dialog from menu when enabled and user logged in", async () => {
    const user = userEvent.setup()
    renderTeamSelector({ showCreateButton: true })

    const select = screen.getByTestId("team-select")
    const combobox = within(select).getByRole("combobox")
    fireEvent.mouseDown(combobox)

    const createOption = await screen.findByTestId("team-option-create")
    await user.click(createOption)

    expect(await screen.findByTestId("team-create-dialog")).toBeInTheDocument()
    expect(screen.getByTestId("team-create-input")).toBeInTheDocument()
  })

  it("shows create button when no teams", () => {
    mockUseTeam.mockReturnValue({ ...baseTeamContext, teams: [] })
    renderTeamSelector()

    expect(screen.getByTestId("team-create-button")).toBeInTheDocument()
  })

  it("disables create button when user is not logged in", () => {
    mockUseSession.mockReturnValue({ data: null })
    mockUseTeam.mockReturnValue({ ...baseTeamContext, teams: [] })
    renderTeamSelector()

    expect(screen.getByTestId("team-create-button")).toBeDisabled()
  })

  it("does not show clear option when no team is selected", async () => {
    mockUseTeam.mockReturnValue({
      ...baseTeamContext,
      selectedTeam: null,
    })
    renderTeamSelector()

    const select = screen.getByTestId("team-select")
    const combobox = within(select).getByRole("combobox")
    fireEvent.mouseDown(combobox)

    expect(await screen.findByTestId("team-option-team-1")).toBeInTheDocument()
    expect(screen.queryByTestId("team-option-empty")).not.toBeInTheDocument()
  })

  it("shows clear option when a team is selected and clears on choose", async () => {
    const user = userEvent.setup()
    renderTeamSelector()

    const select = screen.getByTestId("team-select")
    const combobox = within(select).getByRole("combobox")
    fireEvent.mouseDown(combobox)

    const clearOption = await screen.findByTestId("team-option-empty")
    expect(clearOption).toBeInTheDocument()
    await user.click(clearOption)

    expect(baseTeamContext.selectTeam).toHaveBeenCalledWith(null)
  })

  it("creates a team from a suggested MyClub name with an added suffix", async () => {
    const user = userEvent.setup()
    const createTeam = vi.fn().mockResolvedValue({ id: "pojat-2017-malmi-black" })
    mockUseTeam.mockReturnValue({ ...baseTeamContext, teams: [], createTeam })
    renderTeamSelector()

    await user.click(screen.getByTestId("team-create-button"))
    expect(screen.getByTestId("team-create-submit")).toBeDisabled()

    const input = screen.getByTestId("team-create-input")
    await user.type(input, "2017 malmi")
    await user.click(await screen.findByRole("option", { name: "Pojat 2017 Malmi" }))
    expect(input).toHaveValue("Pojat 2017 Malmi")

    await user.type(input, " Black")
    await user.click(screen.getByTestId("team-create-submit"))

    expect(createTeam.mock.calls[0][0]).toBe("Pojat 2017 Malmi Black")
  })
})
