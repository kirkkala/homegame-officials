"use client"

import { Autocomplete, TextField } from "@mui/material"
import { alpha } from "@mui/material/styles"
import { useTeam } from "./team-context"

/** Searchable team picker: type a year, "tytöt"/"pojat" or an area to narrow the list. */
export function TeamSelector({ fullWidth = false }: { fullWidth?: boolean }) {
  const { teams, selectedTeam, selectTeam, isLoading } = useTeam()

  if (isLoading || teams.length === 0) {
    return null
  }

  return (
    <Autocomplete
      options={teams}
      value={selectedTeam}
      onChange={(_, team) => selectTeam(team?.id ?? null)}
      getOptionLabel={(team) => team.name}
      isOptionEqualToValue={(option, value) => option.id === value.id}
      size="small"
      autoHighlight
      blurOnSelect
      noOptionsText="Ei joukkuetta hakusanalla"
      clearText="Poista valinta"
      openText="Avaa lista"
      closeText="Sulje lista"
      data-testid="team-select"
      sx={(theme) => ({
        width: fullWidth ? "100%" : 300,
        maxWidth: "100%",
        bgcolor: alpha(theme.palette.background.paper, 0.7),
        borderRadius: 1,
      })}
      renderOption={({ key: _key, ...optionProps }, team) => (
        <li key={team.id} {...optionProps} data-testid={`team-option-${team.id}`}>
          {team.name}
        </li>
      )}
      renderInput={(params) => (
        <TextField
          {...params}
          label="Joukkue"
          placeholder="Valitse joukkue"
          slotProps={{
            ...params.slotProps,
            inputLabel: { ...params.slotProps.inputLabel, shrink: true },
          }}
        />
      )}
    />
  )
}
