import { findTeamBySlugOrId, MYCLUB_TEAM_NAMES, stripClubPrefix } from "@/lib/team-naming"
import { slugify } from "@/lib/utils"

describe("MYCLUB_TEAM_NAMES", () => {
  it("has no club prefix and produces unique slugs", () => {
    expect(MYCLUB_TEAM_NAMES.filter((name) => /hnmky/i.test(name))).toEqual([])
    const slugs = MYCLUB_TEAM_NAMES.map(slugify)
    expect(new Set(slugs).size).toBe(slugs.length)
  })
})

describe("stripClubPrefix", () => {
  it("removes a leading HNMKY", () => {
    expect(stripClubPrefix("HNMKY Tytöt 2014 Stadi")).toBe("Tytöt 2014 Stadi")
    expect(stripClubPrefix(" hnmky/pakila T18 ")).toBe("pakila T18")
  })

  it("leaves other names alone", () => {
    expect(stripClubPrefix("Tytöt 2014 Stadi")).toBe("Tytöt 2014 Stadi")
    expect(stripClubPrefix("HNMKY")).toBe("HNMKY")
  })
})

describe("findTeamBySlugOrId", () => {
  const teams = [
    { id: "hnmky-stadi-2014-tytot", slug: "tytot-2014-stadi" },
    { id: "hnmky-vanha", slug: null },
  ]

  it("finds a team by its slug", () => {
    expect(findTeamBySlugOrId(teams, "tytot-2014-stadi")).toBe(teams[0])
  })

  it("finds a team by the id used in old shared links", () => {
    expect(findTeamBySlugOrId(teams, "hnmky-stadi-2014-tytot")).toBe(teams[0])
    expect(findTeamBySlugOrId(teams, "hnmky-vanha")).toBe(teams[1])
  })

  it("returns undefined for unknown or missing values", () => {
    expect(findTeamBySlugOrId(teams, "tuntematon")).toBeUndefined()
    expect(findTeamBySlugOrId(teams, null)).toBeUndefined()
  })
})
