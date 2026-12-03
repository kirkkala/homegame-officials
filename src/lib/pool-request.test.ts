import { getOpenPoolRoles } from "./pool-request"

const pool = { playerName: "Aino", handledBy: "pool" as const, confirmedBy: null }

describe("getOpenPoolRoles", () => {
  it("lists pool shifts without a named junior", () => {
    expect(
      getOpenPoolRoles(
        {
          poytakirja: pool,
          kello: { ...pool, confirmedBy: "Eero" },
          hyokkaysaika: pool,
        },
        true
      )
    ).toEqual(["poytakirja", "hyokkaysaika"])
  })

  it("ignores pool shifts marked taken without a name", () => {
    expect(
      getOpenPoolRoles({ poytakirja: { ...pool, poolTaken: true }, kello: pool }, false)
    ).toEqual(["kello"])
  })

  it("ignores the shot clock when it is disabled", () => {
    expect(getOpenPoolRoles({ poytakirja: null, kello: null, hyokkaysaika: pool }, false)).toEqual(
      []
    )
  })

  it("ignores guardian and unconfirmed shifts", () => {
    expect(
      getOpenPoolRoles(
        {
          poytakirja: { ...pool, handledBy: "guardian", confirmedBy: "Isä" },
          kello: { ...pool, handledBy: null },
        },
        false
      )
    ).toEqual([])
  })
})
