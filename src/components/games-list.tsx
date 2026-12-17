"use client"

import {
  CalendarMonth as CalendarMonthIcon,
  Leaderboard as LeaderboardIcon,
  UploadFile as UploadFileIcon,
} from "@mui/icons-material"
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControlLabel,
  IconButton,
  Snackbar,
  Stack,
  Switch,
  Tooltip,
  Typography,
} from "@mui/material"
import { useQuery } from "@tanstack/react-query"
import Link from "next/link"
import { type ReactNode, useEffect, useRef, useState } from "react"
import { liveTeamListQueryOptions } from "@/lib/live-poll-query-options"
import { getGames, getPlayers } from "@/lib/storage"
import { computePlayerStats, currentSeason, halfSeasonOf, seasonLabel, seasonOf } from "@/lib/utils"
import { FirstAidBagsSummary } from "./first-aid-bags-summary"
import { GameCard } from "./game-card"
import { SeasonSelect } from "./season-select"
import { StatisticsDialog } from "./statistics-dialog"
import { useTeam } from "./team-context"

const MONTH_NAMES = [
  "Tammi",
  "Helmi",
  "Maalis",
  "Huhti",
  "Touko",
  "Kesä",
  "Heinä",
  "Elo",
  "Syys",
  "Loka",
  "Marras",
  "Joulu",
]

const ALL_MONTHS = "all"

/** "2026-10-17" -> "2026-10" */
const monthKey = (date: string) => date.slice(0, 7)

/** "2026-10" -> "Loka 2026" */
const monthLabel = (key: string) => `${MONTH_NAMES[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`

function TeamToolbar({
  name,
  firstAidBagsEnabled,
  onOpenStats,
  extra,
}: {
  name: string
  firstAidBagsEnabled?: boolean
  onOpenStats: () => void
  extra?: ReactNode
}) {
  return (
    // Mobile: title and first aid bags on one paper, extra on its own paper below.
    // Desktop: a single paper with title and extra on the left, bags on the right.
    <Box
      sx={{
        display: { xs: "flex", sm: "grid" },
        flexDirection: "column",
        gridTemplateColumns: "1fr auto",
        gridTemplateRows: "auto 1fr",
        gridTemplateAreas: '"title bags" "extra bags"',
        columnGap: 2,
        rowGap: { xs: 2, sm: 1 },
        bgcolor: { sm: "background.paper" },
        borderRadius: 1,
        px: { sm: 2 },
        py: { sm: 1.5 },
      }}
    >
      {/* A paper on mobile; on desktop its children join the grid directly */}
      <Box
        sx={{
          display: { xs: "flex", sm: "contents" },
          flexDirection: "column",
          gap: 2,
          bgcolor: "background.paper",
          borderRadius: 1,
          px: 2,
          py: 1.5,
        }}
      >
        {/* Desktop padding matches the first aid card's inner padding so the tops line up */}
        <Stack
          direction="row"
          sx={{ gridArea: "title", alignItems: "center", gap: 1, px: { sm: 2 }, pt: { sm: 2 } }}
        >
          <Typography
            variant="h2"
            sx={{ fontWeight: "bold", fontSize: { xs: "1.25rem", sm: "1.5rem" } }}
          >
            {name}
          </Typography>
          <Tooltip title="Toimitsijavuorotilasto">
            <IconButton
              size="small"
              onClick={onOpenStats}
              color="primary"
              aria-label="Näytä tilasto"
            >
              <LeaderboardIcon />
            </IconButton>
          </Tooltip>
        </Stack>
        {firstAidBagsEnabled && (
          <Box sx={{ gridArea: "bags" }}>
            <FirstAidBagsSummary />
          </Box>
        )}
      </Box>
      <Box
        sx={{
          gridArea: "extra",
          // Without content there would be an empty paper on mobile
          display: { xs: extra ? "block" : "none", sm: "block" },
          minWidth: 0,
          bgcolor: "background.paper",
          borderRadius: 1,
          px: 2,
          pt: { xs: 1, sm: 0 },
          pb: { xs: 1, sm: 2 },
        }}
      >
        {extra}
      </Box>
    </Box>
  )
}

export function GamesList() {
  const { selectedTeam, isLoading: teamLoading } = useTeam()
  const [snackbar, setSnackbar] = useState<string | null>(null)
  const [statsDialogOpen, setStatsDialogOpen] = useState(false)
  const prevDataRef = useRef<string | null>(null)
  const [showPastGames, setShowPastGames] = useState(false)
  const [pickedSeason, setPickedSeason] = useState<string | null>(null)
  const [pickedMonth, setPickedMonth] = useState<string | null>(null)

  const {
    data: games = [],
    isLoading: gamesLoading,
    dataUpdatedAt,
  } = useQuery({
    queryKey: ["games", selectedTeam?.id],
    queryFn: () => getGames(selectedTeam!.id),
    enabled: !!selectedTeam,
    ...liveTeamListQueryOptions,
    select: (data) =>
      data.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)),
  })

  const { data: rosterPlayers } = useQuery({
    queryKey: ["players", selectedTeam?.id],
    queryFn: () => getPlayers(selectedTeam!.id),
    enabled: !!selectedTeam,
    ...liveTeamListQueryOptions,
  })

  const rosterPlayerNames = rosterPlayers?.map((p) => p.name)

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const isPast = (date: string) => new Date(date) < today
  const pastGames = games.filter((game) => isPast(game.date))
  const hasPastGames = pastGames.length > 0
  const showPast = showPastGames && hasPastGames
  // Past games are browsed one half season (syksy / kevät) at a time (latest by default)...
  const pastSeasons = [...new Set(pastGames.map((game) => halfSeasonOf(game.date)))]
  const selectedSeason =
    pickedSeason !== null && pastSeasons.includes(pickedSeason) ? pickedSeason : pastSeasons.at(-1)
  const seasonPastGames = pastGames.filter((game) => halfSeasonOf(game.date) === selectedSeason)
  // ...and within it one month at a time (latest month by default) or all at once
  const pastMonths = [...new Set(seasonPastGames.map((game) => monthKey(game.date)))]
  const selectedMonth =
    pickedMonth === ALL_MONTHS || (pickedMonth && pastMonths.includes(pickedMonth))
      ? pickedMonth
      : pastMonths.at(-1)
  const visibleGames = showPast
    ? seasonPastGames.filter(
        (game) => selectedMonth === ALL_MONTHS || monthKey(game.date) === selectedMonth
      )
    : games.filter((game) => !isPast(game.date))
  // Shift counts cover the whole season (syksy + kevät) and start from zero every July
  const statsSeason = currentSeason()
  const statsGames = games.filter((game) => seasonOf(game.date) === statsSeason)
  const playerStats = computePlayerStats(statsGames)

  useEffect(() => {
    if (gamesLoading || !games.length) return

    const dataHash = JSON.stringify(games)
    const timer = setTimeout(() => {
      const prevHash = prevDataRef.current
      prevDataRef.current = dataHash
      if (prevHash !== null && prevHash !== dataHash) {
        setSnackbar("Tiedot päivitetty")
      }
    }, 0)

    return () => clearTimeout(timer)
  }, [dataUpdatedAt, games, gamesLoading])

  if (!selectedTeam) return null

  if (teamLoading || gamesLoading) {
    return (
      <Stack sx={{ alignItems: "center", py: 8 }}>
        <CircularProgress />
      </Stack>
    )
  }

  const monthChip = (month: string, label: string) => (
    <Chip
      key={month}
      label={label}
      color={month === selectedMonth ? "primary" : "default"}
      variant={month === selectedMonth ? "filled" : "outlined"}
      aria-pressed={month === selectedMonth}
      onClick={() => setPickedMonth(month)}
    />
  )

  const viewSelector = hasPastGames ? (
    <Stack spacing={1}>
      <FormControlLabel
        control={<Switch checked={showPast} onChange={(_, checked) => setShowPastGames(checked)} />}
        label="Näytä pelatut pelit"
      />
      {showPast && selectedSeason !== undefined && (
        <>
          {/* The season and the chip that shows all of it; months of the season below */}
          <Stack direction="row" sx={{ alignItems: "center", flexWrap: "wrap", gap: 1 }}>
            <SeasonSelect seasons={pastSeasons} value={selectedSeason} onChange={setPickedSeason} />
            {monthChip(ALL_MONTHS, "Koko kausi")}
          </Stack>
          <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1, pb: 0.5 }}>
            {pastMonths.map((month) => monthChip(month, monthLabel(month)))}
          </Stack>
        </>
      )}
    </Stack>
  ) : undefined

  return (
    <>
      <Stack sx={{ gap: { xs: 2, sm: 3 } }}>
        <TeamToolbar
          name={selectedTeam.name}
          firstAidBagsEnabled={selectedTeam.firstAidBagsEnabled}
          onOpenStats={() => setStatsDialogOpen(true)}
          extra={viewSelector}
        />
        {games.length === 0 ? (
          <Stack sx={{ alignItems: "center", py: 6 }}>
            <CalendarMonthIcon sx={{ fontSize: 64, color: "text.secondary", mb: 2 }} />
            <Typography variant="h5" gutterBottom>
              Ei otteluita joukkueella {selectedTeam.name}
            </Typography>
            <Button
              component={Link}
              href="/hallinta"
              variant="contained"
              startIcon={<UploadFileIcon />}
            >
              Siirry hallintaan
            </Button>
          </Stack>
        ) : visibleGames.length === 0 ? (
          <Stack
            sx={{
              alignItems: "center",
              py: 6,
              bgcolor: "background.paper",
              borderRadius: 1,
              px: 2,
            }}
          >
            <Typography variant="h6" gutterBottom>
              Ei tulevia otteluita
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Valitse &quot;Näytä pelatut pelit&quot; nähdäksesi menneet pelit.
            </Typography>
          </Stack>
        ) : (
          <Stack sx={{ gap: { xs: 1.5, sm: 2 } }}>
            {visibleGames.map((game) => (
              <GameCard
                key={game.id}
                game={game}
                isPast={isPast(game.date)}
                playerStats={playerStats}
                showShotClock={!!selectedTeam.shotClockEnabled}
              />
            ))}
          </Stack>
        )}
      </Stack>

      <Snackbar
        open={!!snackbar}
        autoHideDuration={3000}
        onClose={() => setSnackbar(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
      >
        <Alert severity="info" onClose={() => setSnackbar(null)} variant="filled">
          {snackbar}
        </Alert>
      </Snackbar>

      <StatisticsDialog
        open={statsDialogOpen}
        onClose={() => setStatsDialogOpen(false)}
        games={statsGames}
        season={seasonLabel(statsSeason)}
        rosterPlayerNames={rosterPlayerNames}
      />
    </>
  )
}
