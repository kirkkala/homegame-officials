/// <reference types="@testing-library/jest-dom/vitest" />

import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { TeamSelector } from "@/components/team-selector"

const mockUseTeam = vi.fn()

vi.mock("@/components/team-context", () => ({
  useTeam: () => mockUseTeam(),
}))

const teams = [
  { id: "pojat-2016-stadi", name: "Pojat 2016 Stadi", createdAt: "2025-01-01" },
  { id: "tytot-2014-stadi", name: "Tytöt 2014 Stadi", createdAt: "2025-01-02" },
  { id: "tytot-2016-pakila", name: "Tytöt 2016 Pakila", createdAt: "2025-01-03" },
]

const baseTeamContext = {
  teams,
  selectedTeam: teams[0],
  isLoading: false,
  selectTeam: vi.fn(),
}

const getInput = () => within(screen.getByTestId("team-select")).getByRole("combobox")

describe("TeamSelector", () => {
  beforeEach(() => {
    mockUseTeam.mockReturnValue(baseTeamContext)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it("renders nothing while loading", () => {
    mockUseTeam.mockReturnValue({ ...baseTeamContext, isLoading: true })
    render(<TeamSelector />)

    expect(screen.queryByTestId("team-select")).not.toBeInTheDocument()
  })

  it("renders nothing when there are no teams", () => {
    mockUseTeam.mockReturnValue({ ...baseTeamContext, teams: [], selectedTeam: null })
    render(<TeamSelector />)

    expect(screen.queryByTestId("team-select")).not.toBeInTheDocument()
  })

  it("shows the selected team and lists all teams when opened", async () => {
    const user = userEvent.setup()
    render(<TeamSelector />)

    expect(getInput()).toHaveValue("Pojat 2016 Stadi")
    await user.click(getInput())

    expect(screen.getAllByRole("option")).toHaveLength(3)
  })

  it("updates selection when choosing a team", async () => {
    const user = userEvent.setup()
    render(<TeamSelector />)

    await user.click(getInput())
    await user.click(screen.getByTestId("team-option-tytot-2014-stadi"))

    expect(baseTeamContext.selectTeam).toHaveBeenCalledWith("tytot-2014-stadi")
  })

  it("filters teams by a typed year", async () => {
    const user = userEvent.setup()
    mockUseTeam.mockReturnValue({ ...baseTeamContext, selectedTeam: null })
    render(<TeamSelector />)

    await user.type(getInput(), "2016")

    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Pojat 2016 Stadi",
      "Tytöt 2016 Pakila",
    ])
  })

  it("finds teams without typing the accents", async () => {
    const user = userEvent.setup()
    mockUseTeam.mockReturnValue({ ...baseTeamContext, selectedTeam: null })
    render(<TeamSelector />)

    await user.type(getInput(), "tytot")

    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Tytöt 2014 Stadi",
      "Tytöt 2016 Pakila",
    ])
  })

  it("clears the selection with the clear button", async () => {
    const user = userEvent.setup()
    render(<TeamSelector />)

    await user.click(screen.getByLabelText("Poista valinta"))

    expect(baseTeamContext.selectTeam).toHaveBeenCalledWith(null)
  })
})
