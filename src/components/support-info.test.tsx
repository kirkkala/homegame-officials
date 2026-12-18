/// <reference types="@testing-library/jest-dom/vitest" />

import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { SupportButton } from "@/components/support-info"

const mockUseSession = vi.fn()

vi.mock("next-auth/react", () => ({
  useSession: () => mockUseSession(),
}))

describe("SupportButton", () => {
  it("renders nothing when logged out", () => {
    mockUseSession.mockReturnValue({ data: null, status: "unauthenticated" })
    const { container } = render(<SupportButton />)

    expect(container).toBeEmptyDOMElement()
  })

  it("opens the WhatsApp support info when clicked", async () => {
    mockUseSession.mockReturnValue({
      data: { user: { email: "jojo@example.com" } },
      status: "authenticated",
    })
    const user = userEvent.setup()
    render(<SupportButton />)

    expect(screen.queryByText(/Tarvitsetko apua/)).not.toBeInTheDocument()

    await user.click(screen.getByTestId("support-button"))

    expect(screen.getByText(/Tarvitsetko apua/)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /Liity/i })).toHaveAttribute(
      "href",
      "https://chat.whatsapp.com/DfC9XkpUxxjI86SBwVOqmr?mode=gi_t"
    )
  })
})
