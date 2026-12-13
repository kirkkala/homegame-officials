/**
 * Team naming policy: a team is named like the club's MyClub team, without the
 * "HNMKY" prefix (all teams are HNMKY teams), e.g. "Tytöt 2014 Stadi". A team that is
 * a part of a MyClub team adds its own suffix, e.g. "Pojat 2017 Malmi Black".
 * The slug is generated from the name when the team is created and never changes.
 */

/** MyClub team names offered as suggestions when creating a team. Update when the club's teams change. */
export const MYCLUB_TEAM_NAMES = [
  "Miehet",
  "Naiset/ WU19 SM",
  "U19 Pojat (2008-2009)",
  "U19-U16 Pojat harraste (2008-2011)",
  "U19-U17 Tytöt (2008-2010)",
  "U17-U16 Pojat (2010-2011)",
  "U16 Tytöt (2011)",
  "U15 Pojat 2012",
  "U15 Tytöt 2012",
  "U14 Pojat 2013",
  "U14 Tytöt 2013",
  "Unified Black",
  "Unified White",
  "Pojat 2014 Malmi",
  "Pojat 2014 Pakila",
  "Pojat 2014 Stadi",
  "Pojat 2015 Pakila",
  "Pojat 2015 Stadi",
  "Pojat 2015-2016 Malmi",
  "Pojat 2016 Pakila",
  "Pojat 2016 Stadi",
  "Pojat 2017 Malmi",
  "Pojat 2017 Pakila",
  "Pojat 2017 Stadi",
  "Pojat 2018 Malmi",
  "Pojat 2018 Pakila",
  "Pojat 2018 Stadi",
  "Pojat 2019 Malmi",
  "Pojat 2019 Pakila",
  "Pojat 2019 Stadi",
  "Tytöt 2014 Pakila/Malmi",
  "Tytöt 2014 Stadi",
  "Tytöt 2015 Pakila",
  "Tytöt 2015 Stadi",
  "Tytöt 2016 Pakila",
  "Tytöt 2016 Stadi",
  "Tytöt 2017 Pakila",
  "Tytöt 2017 Stadi",
  "Tytöt 2018 Pakila",
  "Tytöt 2018 Stadi",
  "Tytöt 2018-2019 Malmi",
  "Tytöt 2019 Pakila",
  "Tytöt 2019 Stadi",
  "Tytöt 2020-2021 Pakila",
] as const

/** Drops a leading club prefix: "HNMKY Tytöt 2014 Stadi" -> "Tytöt 2014 Stadi". */
export function stripClubPrefix(name: string): string {
  return name.trim().replace(/^HNMKY[\s/]+(?=\S)/i, "")
}

/**
 * Resolves a ?team= value: the slug wins, the id (= the old slug in links shared
 * before the naming policy) is the fallback.
 */
export function findTeamBySlugOrId<T extends { id: string; slug?: string | null }>(
  teams: readonly T[],
  key: string | null
): T | undefined {
  if (!key) return undefined
  return teams.find((team) => team.slug === key) ?? teams.find((team) => team.id === key)
}
