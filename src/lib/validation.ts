import { z } from "zod/v4"
import { stripClubPrefix } from "./team-naming"

// Shared string constraints
const nameString = z.string().min(1).max(100).trim()
const idString = z.string().min(1).max(100)
const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)")
const timeString = z.string().regex(/^\d{2}:\d{2}$/, "Invalid time format (HH:mm)")
const emailString = z
  .string()
  .email()
  .max(255)
  .transform((value) => value.trim().toLowerCase())

// Team schemas
// All teams are HNMKY teams, so the club prefix is left out of team names
const teamNameString = nameString.transform(stripClubPrefix)

export const createTeamSchema = z.object({
  name: teamNameString,
})

// Player schemas
export const createPlayerSchema = z.object({
  name: nameString,
  teamId: idString,
})

// Official assignment schema
const officialAssignmentSchema = z
  .object({
    playerName: nameString,
    handledBy: z.enum(["guardian", "pool"]).nullable(),
    confirmedBy: z.string().max(100).nullable(),
    poolTaken: z.boolean().optional(),
  })
  .nullable()

// Game schemas
export const createGameSchema = z.object({
  divisionId: z.string().max(50).default(""),
  homeTeam: nameString,
  awayTeam: nameString,
  isHomeGame: z.boolean(),
  date: dateString,
  time: timeString,
  location: z.string().max(200).default(""),
})

export const createGamesSchema = z.object({
  games: z.array(createGameSchema).min(1).max(500),
  teamId: idString,
})

export const updateGameSchema = z.object({
  officials: z
    .object({
      poytakirja: officialAssignmentSchema.optional(),
      kello: officialAssignmentSchema.optional(),
      hyokkaysaika: officialAssignmentSchema.optional(),
    })
    .optional(),
  teamId: idString.optional(),
  isHomeGame: z.boolean().optional(),
  divisionId: z.string().max(50).optional(),
  homeTeam: nameString.optional(),
  awayTeam: nameString.optional(),
  date: dateString.optional(),
  time: timeString.optional(),
  location: z.string().max(200).optional(),
})

export const updateTeamSettingsSchema = z
  .object({
    name: teamNameString.optional(),
    firstAidBagsEnabled: z.boolean().optional(),
    firstAidBagCount: z.number().int().min(1).max(6).optional(),
    shotClockEnabled: z.boolean().optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "At least one setting must be provided",
  })

export const teamManagerSchema = z.object({
  email: emailString,
})

export const updateBagHolderSchema = z.object({
  teamId: idString,
  bagNumber: z.number().int().min(1).max(6),
  holder: z.object({ name: nameString }).nullable(),
})

const reboundSide = z.enum(["home", "away"])
const reboundToken = z.string().min(1).max(100)

const score = z.number().int().min(0).max(199)

export const saveGameResultSchema = z.object({
  home: score,
  away: score,
})

export const reboundActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("claim"),
    name: nameString,
    token: z.string().max(100).optional(),
    takeOver: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("release"),
    token: reboundToken,
  }),
  z.object({
    action: z.literal("add"),
    token: reboundToken,
    basket: reboundSide,
    winner: reboundSide,
  }),
  z.object({
    action: z.literal("remove"),
    token: reboundToken,
    basket: reboundSide,
    winner: reboundSide,
  }),
  z.object({
    action: z.literal("trackBaskets"),
    token: reboundToken,
    enabled: z.boolean(),
  }),
])

// Helper to validate and return parsed data or error response
export function validate<T>(
  schema: z.ZodSchema<T>,
  data: unknown
): { success: true; data: T } | { success: false; error: string } {
  const result = schema.safeParse(data)
  if (result.success) {
    return { success: true, data: result.data }
  }
  const errors = z.prettifyError(result.error)
  return { success: false, error: errors }
}
