import type { Game } from "./storage"

export type Role = "poytakirja" | "kello" | "hyokkaysaika"

export const ROLE_LABELS: Record<Role, string> = {
  poytakirja: "Pöytäkirja (eSCO)",
  kello: "Kello (tulostaulu)",
  hyokkaysaika: "Hyökkäysaika (24 s)",
}

/** Pool shifts that still lack a named junior, in display order. */
export function getOpenPoolRoles(officials: Game["officials"], shotClockEnabled: boolean): Role[] {
  const roles: Role[] = shotClockEnabled
    ? ["poytakirja", "kello", "hyokkaysaika"]
    : ["poytakirja", "kello"]
  return roles.filter((role) => {
    const assignment = officials[role]
    return assignment?.handledBy === "pool" && !assignment.confirmedBy
  })
}
