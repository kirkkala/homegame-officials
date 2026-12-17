"use client"

import { EmojiEvents as EmojiEventsIcon, Leaderboard as LeaderboardIcon } from "@mui/icons-material"
import {
  Box,
  Dialog,
  DialogContent,
  DialogTitle,
  List,
  ListItem,
  ListItemText,
  Stack,
  Typography,
} from "@mui/material"
import type { Game } from "@/lib/storage"
import { computePlayerStatsArray } from "@/lib/utils"
import { DialogCloseButton } from "./dialog-close-button"

const MEDAL_COLORS = {
  gold: "#FFD700",
  silver: "#C0C0C0",
  bronze: "#CD7F32",
} as const

function getMedalColor(stats: { count: number }[], index: number): string | undefined {
  if (stats.length === 0) return undefined

  const currentCount = stats[index]?.count
  if (currentCount === undefined) return undefined

  // No medals if everyone has the same count (no clear winner)
  const uniqueCounts = new Set(stats.map((stat) => stat.count))
  if (uniqueCounts.size === 1) return undefined

  // Rank is 1 + count of players with higher scores
  const rank = stats.filter((stat) => stat.count > currentCount).length + 1

  if (rank > 3) return undefined

  // Count how many players share this rank
  const playersAtThisRank = stats.filter((stat) => stat.count === currentCount).length

  // No medal if more than 2 players share the position
  if (playersAtThisRank > 2) return undefined

  switch (rank) {
    case 1:
      return MEDAL_COLORS.gold
    case 2:
      return MEDAL_COLORS.silver
    case 3:
      return MEDAL_COLORS.bronze
    default:
      return undefined
  }
}

type StatisticsDialogProps = {
  open: boolean
  onClose: () => void
  games: Game[]
  /** Season the games are from, e.g. "2026–2027" */
  season?: string
  /** Roster names from hallinta; players with no confirmed shifts appear with count 0 */
  rosterPlayerNames?: string[]
}

export function StatisticsDialog({
  open,
  onClose,
  games,
  season,
  rosterPlayerNames,
}: StatisticsDialogProps) {
  const stats = computePlayerStatsArray(games, rosterPlayerNames)

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>
        <Stack
          direction="row"
          sx={{
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Stack
            direction="row"
            sx={{
              alignItems: "center",
              gap: 1,
            }}
          >
            <LeaderboardIcon color="primary" />
            <Typography variant="h6" component="span">
              Toimitsijavuorotilasto
            </Typography>
          </Stack>
          <DialogCloseButton onClick={onClose} />
        </Stack>
      </DialogTitle>
      <DialogContent>
        <Typography
          variant="caption"
          component="div"
          sx={{
            color: "text.secondary",
            mb: 2,
          }}
        >
          Tilasto näyttää kuinka monta toimitsijavuoroa (pöytäkirja, kello tai hyökkäysaika)
          kullakin pelaajalla on vahvistettuna{season ? ` kaudella ${season}` : ""}.
        </Typography>
        {stats.length === 0 ? (
          <Box
            sx={{
              py: 4,
              textAlign: "center",
            }}
          >
            <Typography
              sx={{
                color: "text.secondary",
              }}
            >
              Ei vielä vahvistettuja toimitsijavuoroja.
            </Typography>
          </Box>
        ) : (
          <List disablePadding>
            {stats.map((stat, index) => {
              const medalColor = getMedalColor(stats, index)
              return (
                <ListItem
                  key={stat.name}
                  sx={{
                    py: 1,
                    borderBottom: index < stats.length - 1 ? 1 : 0,
                    borderColor: "divider",
                  }}
                >
                  <Stack
                    direction="row"
                    sx={{
                      alignItems: "center",
                      gap: 1.5,
                      minWidth: 40,
                    }}
                  >
                    {medalColor ? (
                      <EmojiEventsIcon sx={{ color: medalColor, fontSize: "1.5rem" }} />
                    ) : (
                      <Typography
                        variant="body2"
                        sx={{
                          color: "text.secondary",
                          width: 24,
                          textAlign: "center",
                        }}
                      >
                        {index + 1}.
                      </Typography>
                    )}
                  </Stack>
                  <ListItemText
                    primary={stat.name}
                    slotProps={{
                      primary: { sx: { fontWeight: medalColor ? 600 : 400 } },
                    }}
                  />
                  <Typography
                    variant="body1"
                    color={medalColor ? "primary.main" : "text.secondary"}
                    sx={{
                      fontWeight: "bold",
                    }}
                  >
                    {stat.count}
                  </Typography>
                </ListItem>
              )
            })}
          </List>
        )}
      </DialogContent>
    </Dialog>
  )
}
