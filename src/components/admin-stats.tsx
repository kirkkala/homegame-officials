"use client"

import {
  Checkbox,
  CircularProgress,
  FormControlLabel,
  FormGroup,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  Typography,
} from "@mui/material"
import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import type { UsageStats } from "@/lib/admin-stats"
import { getAdminStats } from "@/lib/storage"

const agreedShifts = (stats: UsageStats) => stats.guardianShifts + stats.poolShifts

/** "12 (67 %)" – share of the shifts that have a doer agreed. */
const withShare = (count: number, stats: UsageStats) => {
  const agreed = agreedShifts(stats)
  return agreed === 0 ? "0" : `${count} (${Math.round((count / agreed) * 100)} %)`
}

const COLUMNS: {
  label: string
  value: (stats: UsageStats) => number
  text?: (stats: UsageStats) => string
}[] = [
  { label: "Ottelut", value: (stats) => stats.games },
  { label: "Kotiottelut", value: (stats) => stats.homeGames },
  {
    label: "Vuoroja sovittu",
    value: agreedShifts,
    text: (stats) => `${agreedShifts(stats)}/${stats.shiftSlots}`,
  },
  {
    label: "Huoltajat",
    value: (stats) => stats.guardianShifts,
    text: (stats) => withShare(stats.guardianShifts, stats),
  },
  {
    label: "Juniorit",
    value: (stats) => stats.poolShifts,
    text: (stats) => withShare(stats.poolShifts, stats),
  },
  { label: "Tilastoitu", value: (stats) => stats.statGames },
  { label: "Tulokset", value: (stats) => stats.resultGames },
]

type Column = (typeof COLUMNS)[number]

function StatsCells({
  columns,
  stats,
  bold,
}: {
  columns: Column[]
  stats: UsageStats
  bold?: boolean
}) {
  return columns.map((column) => (
    <TableCell
      key={column.label}
      align="right"
      sx={{ textWrap: "nowrap", fontWeight: bold ? 700 : undefined }}
    >
      {column.text ? column.text(stats) : column.value(stats)}
    </TableCell>
  ))
}

const NAME_LABEL = "Joukkue"

/** Sorted column by its label. */
type Sort = { column: string; direction: "asc" | "desc" }

const SORT_BY_NAME: Sort = { column: NAME_LABEL, direction: "asc" }

// Names start from A, numbers from the biggest
const defaultDirection = (label: string) => (label === NAME_LABEL ? "asc" : "desc")

export function AdminStats() {
  const { data: stats, isLoading } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: getAdminStats,
  })
  const [sort, setSort] = useState<Sort>(SORT_BY_NAME)
  const [hidden, setHidden] = useState<string[]>([])
  const columns = COLUMNS.filter((column) => !hidden.includes(column.label))

  const toggleColumn = (label: string) => {
    setHidden((current) =>
      current.includes(label) ? current.filter((item) => item !== label) : [...current, label]
    )
    // A hidden column cannot stay as the sorted one
    if (sort.column === label) setSort(SORT_BY_NAME)
  }

  // A second click on the same heading reverses the order
  const toggleSort = (column: string) =>
    setSort((current) =>
      current.column === column
        ? { column, direction: current.direction === "asc" ? "desc" : "asc" }
        : { column, direction: defaultDirection(column) }
    )

  const sortedTeams = (stats?.teams ?? []).toSorted((teamA, teamB) => {
    const byName = teamA.name.localeCompare(teamB.name, "fi")
    const order = sort.direction === "asc" ? 1 : -1
    const column = COLUMNS.find(({ label }) => label === sort.column)
    if (!column) return order * byName
    return order * (column.value(teamA) - column.value(teamB)) || byName
  })

  const sortLabel = (label: string) => (
    <TableSortLabel
      active={sort.column === label}
      direction={sort.column === label ? sort.direction : defaultDirection(label)}
      onClick={() => toggleSort(label)}
    >
      {label}
    </TableSortLabel>
  )

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack sx={{ gap: 2 }}>
        <Typography component="h3" variant="h6">
          Käyttötilastot
        </Typography>
        {isLoading ? (
          <Stack sx={{ alignItems: "center", py: 2 }}>
            <CircularProgress size={24} />
          </Stack>
        ) : !stats ? (
          <Typography variant="body2" sx={{ color: "error.main" }}>
            Tilastojen haku epäonnistui.
          </Typography>
        ) : (
          <>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              {stats.total.statTeams}/{stats.total.teams} joukkuetta on tilastoinut levypalloja
              vähintään yhdessä ottelussa. Toimitsijavuorot lasketaan kotiotteluista: sovittu =
              vuorolle on merkitty huoltaja tai pooli, ja osuudet ovat sovituista vuoroista.
            </Typography>
            <FormGroup row aria-label="Näytettävät sarakkeet" sx={{ columnGap: 1 }}>
              {COLUMNS.map((column) => (
                <FormControlLabel
                  key={column.label}
                  label={column.label}
                  slotProps={{ typography: { variant: "body2" } }}
                  control={
                    <Checkbox
                      size="small"
                      checked={!hidden.includes(column.label)}
                      onChange={() => toggleColumn(column.label)}
                    />
                  }
                />
              ))}
            </FormGroup>
            {/* The header row sticks inside this scroll area */}
            <TableContainer sx={{ maxHeight: "70vh" }}>
              <Table
                size="small"
                stickyHeader
                sx={{ "& .MuiTableCell-stickyHeader": { bgcolor: "background.paper" } }}
              >
                <TableHead>
                  <TableRow>
                    <TableCell sortDirection={sort.column === NAME_LABEL ? sort.direction : false}>
                      {sortLabel(NAME_LABEL)}
                    </TableCell>
                    {columns.map((column) => (
                      <TableCell
                        key={column.label}
                        align="right"
                        sortDirection={sort.column === column.label ? sort.direction : false}
                        sx={{ textWrap: "nowrap" }}
                      >
                        {sortLabel(column.label)}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {sortedTeams.map((team) => (
                    <TableRow key={team.id} hover>
                      <TableCell component="th" scope="row" sx={{ textWrap: "nowrap" }}>
                        {team.name}
                      </TableCell>
                      <StatsCells columns={columns} stats={team} />
                    </TableRow>
                  ))}
                  <TableRow>
                    <TableCell component="th" scope="row" sx={{ fontWeight: 700 }}>
                      Yhteensä
                    </TableCell>
                    <StatsCells columns={columns} stats={stats.total} bold />
                  </TableRow>
                </TableBody>
              </Table>
            </TableContainer>
          </>
        )}
      </Stack>
    </Paper>
  )
}
