/// <reference types="@testing-library/jest-dom/vitest" />

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { CreateTeamButton } from "@/components/create-team-button"

const mockUseTeam = vi.fn()

vi.mock("@/components/team-context", () => ({
  useTeam: () => mockUseTeam(),
}))

const renderCreateTeamButton = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <CreateTeamButton />
    </QueryClientProvider>
  )
}

describe("CreateTeamButton", () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it("creates a team from a suggested MyClub name with an added suffix", async () => {
    const user = userEvent.setup()
    const createTeam = vi.fn().mockResolvedValue({ id: "pojat-2017-malmi-black" })
    mockUseTeam.mockReturnValue({ createTeam })
    renderCreateTeamButton()

    expect(screen.queryByTestId("team-create-dialog")).not.toBeInTheDocument()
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

  it("shows the server error and keeps the dialog open", async () => {
    const user = userEvent.setup()
    const createTeam = vi.fn().mockRejectedValue(new Error("Joukkue tällä nimellä on jo olemassa"))
    mockUseTeam.mockReturnValue({ createTeam })
    renderCreateTeamButton()

    await user.click(screen.getByTestId("team-create-button"))
    await user.type(screen.getByTestId("team-create-input"), "Tytöt 2014 Stadi")
    await user.click(screen.getByTestId("team-create-submit"))

    expect(await screen.findByText("Joukkue tällä nimellä on jo olemassa")).toBeInTheDocument()
    expect(screen.getByTestId("team-create-dialog")).toBeInTheDocument()
  })
})
