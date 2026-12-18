"use client"

import { Add as AddIcon } from "@mui/icons-material"
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from "@mui/material"
import { useMutation } from "@tanstack/react-query"
import { useState } from "react"
import { MYCLUB_TEAM_NAMES } from "@/lib/team-naming"
import { useTeam } from "./team-context"

/** Button that opens the create team dialog. The new team becomes the selected team. */
export function CreateTeamButton() {
  const { createTeam } = useTeam()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [newTeamName, setNewTeamName] = useState("")

  const createMutation = useMutation({
    mutationFn: (name: string) => createTeam(name),
    onSuccess: () => {
      setNewTeamName("")
      setDialogOpen(false)
    },
  })

  const handleCloseDialog = () => {
    if (createMutation.isPending) return
    setDialogOpen(false)
    setNewTeamName("")
    createMutation.reset()
  }

  const handleCreateTeam = () => {
    if (newTeamName.trim()) {
      createMutation.mutate(newTeamName.trim())
    }
  }

  return (
    <>
      <Button
        size="small"
        startIcon={<AddIcon />}
        onClick={() => setDialogOpen(true)}
        data-testid="team-create-button"
        sx={{
          textTransform: "none",
          color: "text.secondary",
          "&:hover": { bgcolor: "transparent", color: "primary.main" },
        }}
      >
        Luo uusi joukkue
      </Button>

      <Dialog
        open={dialogOpen}
        onClose={handleCloseDialog}
        maxWidth="xs"
        fullWidth
        data-testid="team-create-dialog"
      >
        <DialogTitle>Luo uusi joukkue</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 1 }}>
            {createMutation.error && (
              <Alert severity="warning" sx={{ mb: 2 }}>
                {createMutation.error instanceof Error
                  ? createMutation.error.message
                  : "Joukkueen luonti epäonnistui"}
              </Alert>
            )}
            <Autocomplete
              freeSolo
              options={MYCLUB_TEAM_NAMES}
              inputValue={newTeamName}
              onInputChange={(_, value) => {
                setNewTeamName(value)
                createMutation.reset()
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  autoFocus
                  fullWidth
                  label="Joukkueen nimi"
                  placeholder="esim. Tytöt 2014 Stadi"
                  helperText="Valitse joukkueesi nimi listalta. Lisää tarvittaessa tarkenne, esim. Pojat 2017 Malmi Black. HNMKY-alkua ei tarvita, koska kaikki sovellusta käyttävät joukkueet ovat Namikasta."
                  slotProps={{
                    ...params.slotProps,
                    htmlInput: {
                      ...params.slotProps.htmlInput,
                      maxLength: 100,
                      "data-testid": "team-create-input",
                    },
                  }}
                  error={!!createMutation.error}
                />
              )}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog} disabled={createMutation.isPending}>
            Peruuta
          </Button>
          <Button
            variant="contained"
            onClick={handleCreateTeam}
            disabled={!newTeamName.trim() || createMutation.isPending}
            data-testid="team-create-submit"
            startIcon={
              createMutation.isPending ? <CircularProgress size={20} color="inherit" /> : null
            }
          >
            {createMutation.isPending ? "Luodaan..." : "Luo joukkue"}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
