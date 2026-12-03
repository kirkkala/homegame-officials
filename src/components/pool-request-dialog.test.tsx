/// <reference types="@testing-library/jest-dom/vitest" />

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { PoolRequestDialog } from "@/components/pool-request-dialog"
import type { Game } from "@/lib/storage"

const game = {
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
    poytakirja: { handledBy: "pool" },
    kello: null,
  },
  createdAt: "2025-01-01T00:00:00Z",
} as unknown as Game

/** fetch that stays pending until the test resolves it, one call at a time. */
const pendingResponses: ((res: Response) => void)[] = []
const resolveNextImage = () =>
  pendingResponses.shift()?.(new Response(new Blob(["png"], { type: "image/png" })))

const renderDialog = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <PoolRequestDialog onClose={vi.fn()} game={game} showShotClock={false} />
    </QueryClientProvider>
  )
}

const saveButton = () => screen.getByText("Tallenna").closest("a")

describe("PoolRequestDialog", () => {
  beforeEach(() => {
    pendingResponses.length = 0
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>((resolve) => pendingResponses.push(resolve)))
    )
    URL.createObjectURL = vi.fn(() => "blob:preview")
    URL.revokeObjectURL = vi.fn()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("shows a loader until the image is ready", async () => {
    renderDialog()

    expect(screen.getByRole("progressbar", { name: "Kuvaa luodaan" })).toBeInTheDocument()
    expect(saveButton()).toHaveAttribute("aria-disabled", "true")

    resolveNextImage()

    expect(await screen.findByTestId("pool-image-preview")).toBeInTheDocument()
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument()
    expect(saveButton()).not.toHaveAttribute("aria-disabled")
  })

  it("shows the loader and blocks saving while a changed image loads", async () => {
    const user = userEvent.setup()
    renderDialog()
    resolveNextImage()
    await screen.findByTestId("pool-image-preview")

    await user.click(screen.getByRole("checkbox", { name: "Kello" }))

    // Old image stays visible under the loader, but can't be saved by mistake.
    expect(screen.getByRole("progressbar", { name: "Kuvaa luodaan" })).toBeInTheDocument()
    expect(screen.getByTestId("pool-image-preview")).toBeInTheDocument()
    expect(saveButton()).toHaveAttribute("aria-disabled", "true")
    expect(fetch).toHaveBeenLastCalledWith("/api/games/game-1/pool-image?r=poytakirja,kello")

    resolveNextImage()

    await waitFor(() => expect(screen.queryByRole("progressbar")).not.toBeInTheDocument())
    expect(saveButton()).not.toHaveAttribute("aria-disabled")
  })
})
