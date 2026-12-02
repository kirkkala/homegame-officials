import type { Game, OfficialAssignment } from "./storage"

export type Role = "poytakirja" | "kello" | "hyokkaysaika"

export const ROLE_LABELS: Record<Role, string> = {
  poytakirja: "Pöytäkirja (eSCO)",
  kello: "Kello (tulostaulu)",
  hyokkaysaika: "Hyökkäysaika (24 s)",
}

/** Pool shift still free: nobody has agreed to do it yet. */
export const isPoolShiftOpen = (assignment: OfficialAssignment | null | undefined) =>
  assignment?.handledBy === "pool" && !assignment.confirmedBy && !assignment.poolTaken

/** Pool shifts that are still free, in display order. */
export function getOpenPoolRoles(officials: Game["officials"], shotClockEnabled: boolean): Role[] {
  const roles: Role[] = shotClockEnabled
    ? ["poytakirja", "kello", "hyokkaysaika"]
    : ["poytakirja", "kello"]
  return roles.filter((role) => isPoolShiftOpen(officials[role]))
}
