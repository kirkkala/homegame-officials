/// <reference types="@testing-library/jest-dom/vitest" />

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { UsageStats } from "@/lib/admin-stats"
import * as storage from "@/lib/storage"
import { AdminStats } from "./admin-stats"

vi.mock("@/lib/storage", () => ({
  getAdminStats: vi.fn(),
}))

const usage = (overrides: Partial<UsageStats> = {}): UsageStats => ({
  games: 0,
  homeGames: 0,
  shiftSlots: 0,
  guardianShifts: 0,
  poolShifts: 0,
  statGames: 0,
  resultGames: 0,
  ...overrides,
})

const renderStats = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AdminStats />
    </QueryClientProvider>
  )

describe("AdminStats", () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it("shows usage per team and in total", async () => {
    const t14 = usage({
      games: 20,
      homeGames: 10,
      shiftSlots: 20,
      guardianShifts: 9,
      poolShifts: 3,
      statGames: 4,
    })
    vi.mocked(storage.getAdminStats).mockResolvedValue({
      total: { ...t14, teams: 2, statTeams: 1 },
      teams: [
        { id: "t1", name: "HNMKY T14 Stadi", ...t14 },
        { id: "t2", name: "HNMKY P13 Stadi", ...usage() },
      ],
    })
    renderStats()

    const row = (await screen.findByText("HNMKY T14 Stadi")).closest("tr") as HTMLElement
    expect(within(row).getByText("12/20")).toBeInTheDocument()
    expect(within(row).getByText("9 (75 %)")).toBeInTheDocument()
    expect(within(row).getByText("3 (25 %)")).toBeInTheDocument()

    expect(screen.getByText("HNMKY P13 Stadi")).toBeInTheDocument()
    expect(screen.getByText("0/0")).toBeInTheDocument()
    expect(screen.getByText("Yhteensä")).toBeInTheDocument()
    expect(screen.getByText(/1\/2 joukkuetta on tilastoinut/)).toBeInTheDocument()
  })

  it("sorts the teams by a column when its heading is clicked", async () => {
    vi.mocked(storage.getAdminStats).mockResolvedValue({
      total: { ...usage({ games: 30 }), teams: 3, statTeams: 0 },
      teams: [
        { id: "a", name: "Alfa", ...usage({ games: 5 }) },
        { id: "b", name: "Beta", ...usage({ games: 20 }) },
        { id: "c", name: "Gamma", ...usage({ games: 5 }) },
      ],
    })
    renderStats()

    const names = () =>
      screen
        .getAllByRole("rowheader")
        .map((cell) => cell.textContent)
        .filter((name) => name !== "Yhteensä")

    await screen.findByText("Alfa")
    expect(names()).toEqual(["Alfa", "Beta", "Gamma"])

    // Numbers start from the biggest; the total row stays last
    await userEvent.click(screen.getByRole("button", { name: /^Ottelut/ }))
    expect(names()).toEqual(["Beta", "Alfa", "Gamma"])
    expect(screen.getAllByRole("rowheader").at(-1)).toHaveTextContent("Yhteensä")

    await userEvent.click(screen.getByRole("button", { name: /^Ottelut/ }))
    expect(names()).toEqual(["Alfa", "Gamma", "Beta"])

    await userEvent.click(screen.getByRole("button", { name: /^Joukkue/ }))
    expect(names()).toEqual(["Alfa", "Beta", "Gamma"])
  })

  it("hides and shows a column from the options above the table", async () => {
    vi.mocked(storage.getAdminStats).mockResolvedValue({
      total: { ...usage(), teams: 1, statTeams: 0 },
      teams: [{ id: "a", name: "Alfa", ...usage() }],
    })
    renderStats()

    const option = await screen.findByRole("checkbox", { name: "Tulokset" })
    expect(option).toBeChecked()
    expect(screen.getAllByRole("columnheader")).toHaveLength(8)

    await userEvent.click(option)
    expect(screen.queryByRole("columnheader", { name: /Tulokset/ })).not.toBeInTheDocument()
    expect(screen.getAllByRole("columnheader")).toHaveLength(7)

    await userEvent.click(option)
    expect(screen.getByRole("columnheader", { name: /Tulokset/ })).toBeInTheDocument()
  })

  it("shows an error when the statistics cannot be loaded", async () => {
    vi.mocked(storage.getAdminStats).mockRejectedValue(new Error("fail"))
    renderStats()

    expect(await screen.findByText("Tilastojen haku epäonnistui.")).toBeInTheDocument()
  })
})
