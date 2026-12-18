import { MenuItem, TextField } from "@mui/material"
import { halfSeasonLabel } from "@/lib/utils"

/** Picks a half season (syyskausi or kevätkausi), e.g. "2026-2" shown as "Syksy 2026" */
export function SeasonSelect({
  seasons,
  value,
  onChange,
}: {
  seasons: string[]
  value: string
  onChange: (halfSeason: string) => void
}) {
  return (
    <TextField
      select
      size="small"
      label="Kausi"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      sx={{ minWidth: 160, alignSelf: "flex-start" }}
    >
      {seasons.map((season) => (
        <MenuItem key={season} value={season}>
          {halfSeasonLabel(season)}
        </MenuItem>
      ))}
    </TextField>
  )
}
