"use client"

import {
  AvTimer as AvTimerIcon,
  Campaign as CampaignIcon,
  CheckCircle as CheckCircleIcon,
  Clear as ClearIcon,
  ExpandMore as ExpandMoreIcon,
  Group as GroupIcon,
  HourglassEmpty as HourglassEmptyIcon,
  LaptopChromebook as LaptopChromebookIcon,
  Person as PersonIcon,
  Search as SearchIcon,
  SwapHoriz as SwapHorizIcon,
  Timer as TimerIcon,
} from "@mui/icons-material"
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControlLabel,
  InputAdornment,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from "@mui/material"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { type ElementType, type ReactNode, useEffect, useRef, useState } from "react"
import { isPoolShiftOpen, ROLE_LABELS, type Role } from "@/lib/pool-request"
import { getPlayers, type OfficialAssignment, type Player, updateOfficial } from "@/lib/storage"
import { formatDate } from "@/lib/utils"
import { DialogCloseButton } from "./dialog-close-button"
import { topAlignedDialogSx } from "./pool-request-dialog"

export const ROLES = {
  poytakirja: { label: ROLE_LABELS.poytakirja, Icon: LaptopChromebookIcon },
  kello: { label: ROLE_LABELS.kello, Icon: TimerIcon },
  hyokkaysaika: { label: ROLE_LABELS.hyokkaysaika, Icon: AvTimerIcon },
} as const

/** Searchable player list, shared by the initial selection and the "change player" flows. */
function PlayerPicker({
  players,
  loading,
  playerStats,
  onSelect,
}: {
  players: Player[]
  loading: boolean
  playerStats?: Map<string, number>
  onSelect: (playerName: string) => void
}) {
  const [search, setSearch] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)

  // Focus the search once players are available. Runs after the dialog/accordion
  // has mounted the field (via rAF, so it wins over the Dialog's initial focus).
  useEffect(() => {
    if (loading || players.length === 0) return
    const raf = requestAnimationFrame(() => inputRef.current?.focus())
    return () => cancelAnimationFrame(raf)
  }, [loading, players.length])

  if (loading) {
    return (
      <Stack
        direction="row"
        spacing={1}
        sx={{
          alignItems: "center",
          px: 2,
          py: 1.5,
        }}
      >
        <CircularProgress size={20} />
        <Typography variant="body2">Ladataan...</Typography>
      </Stack>
    )
  }

  if (players.length === 0) {
    return (
      <Typography variant="body2" sx={{ px: 2, py: 1.5 }}>
        Ei pelaajia{" "}
        <Typography component="span" sx={{ fontSize: "0.8rem" }}>
          (lisää pelaajia hallinnan kautta)
        </Typography>
      </Typography>
    )
  }

  const query = search.trim().toLowerCase()
  const filtered = [...players]
    .filter((player) => player.name.toLowerCase().includes(query))
    .sort((a, b) => a.name.localeCompare(b.name, "fi"))

  return (
    <>
      <Box sx={{ px: 1.5, pb: 1 }}>
        <TextField
          inputRef={inputRef}
          fullWidth
          size="small"
          placeholder="Etsi..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            },
            htmlInput: { "data-testid": "official-player-search" },
          }}
        />
      </Box>
      <List
        disablePadding
        sx={{ display: "flex", flexDirection: "column", maxHeight: 240, overflowY: "auto" }}
      >
        {filtered.length === 0 ? (
          <ListItemButton disabled>
            <ListItemText>Ei hakua vastaavia pelaajia</ListItemText>
          </ListItemButton>
        ) : (
          filtered.map((player) => {
            const shiftCount = playerStats?.get(player.name) ?? 0
            return (
              <ListItemButton
                key={player.id}
                onClick={() => onSelect(player.name)}
                data-testid={`official-player-${player.id}`}
              >
                <ListItemText>{player.name}</ListItemText>
                <Typography
                  variant="body2"
                  sx={{
                    color: "text.secondary",
                    ml: 2,
                  }}
                >
                  {shiftCount}
                </Typography>
              </ListItemButton>
            )
          })
        )}
      </List>
    </>
  )
}

/**
 * Shared dialog header showing the official role, contextual action and game info.
 * Reused across the selection, confirm-handler and destructive-confirm dialogs so
 * every dialog surfaces the same "which official / which game" context.
 */
function OfficialDialogHeader({
  Icon,
  label,
  action,
  gameDivisionId,
  gameDate,
  gameTime,
  gameName,
  onClose,
}: {
  Icon: ElementType
  label: string
  action?: string
  gameDivisionId?: string | null
  gameDate: string
  gameTime: string
  gameName: string
  onClose?: () => void
}) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Stack
        direction="row"
        spacing={1}
        sx={{
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Stack
          direction="row"
          spacing={1}
          sx={{
            alignItems: "center",
            minWidth: 0,
          }}
        >
          <Icon sx={{ color: "text.secondary", flexShrink: 0 }} />
          <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.3 }} noWrap>
            {label}
          </Typography>
        </Stack>
        {onClose && <DialogCloseButton onClick={onClose} />}
      </Stack>
      {action && (
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {action}
        </Typography>
      )}
      <Typography
        variant="body2"
        sx={{
          color: "text.secondary",
        }}
      >
        {[gameDivisionId ?? null, `${formatDate(gameDate)} klo ${gameTime}`]
          .filter(Boolean)
          .join(" / ")}
      </Typography>
      <Typography variant="body2">{gameName}</Typography>
    </Box>
  )
}

export function OfficialAssigner({
  gameId,
  role,
  assignment,
  teamId,
  gameName,
  gameDivisionId,
  gameDate,
  gameTime,
  playerStats,
  onAskPool,
}: {
  gameId: string
  role: Role
  assignment: OfficialAssignment | null
  teamId: string
  gameName: string
  gameDivisionId?: string | null
  gameDate: string
  gameTime: string
  playerStats?: Map<string, number>
  /** Opens the "Kysy poolista" image dialog; only for upcoming home games. */
  onAskPool?: (role: Role) => void
}) {
  const queryClient = useQueryClient()
  const [selectionOpen, setSelectionOpen] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [dialogType, setDialogType] = useState<"guardian" | "pool">("guardian")
  const [name, setName] = useState("")
  const [poolFound, setPoolFound] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean
    message: ReactNode
    onConfirm: () => void
  }>({ open: false, message: null, onConfirm: () => {} })
  const { label, Icon } = ROLES[role]

  // Mutation for updating official
  const mutation = useMutation({
    mutationFn: (newAssignment: OfficialAssignment | null) =>
      updateOfficial(gameId, teamId, role, newAssignment),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["games"] })
    },
    onError: (error) => {
      const message =
        error instanceof Error ? error.message : "Toimitsijavastuun päivitys epäonnistui"
      setErrorMessage(message)
    },
  })

  // Use mutation data until prop catches up (prevents flicker after save)
  const isPropStale =
    mutation.isSuccess && assignment?.playerName !== mutation.variables?.playerName
  const displayAssignment = mutation.isPending || isPropStale ? mutation.variables : assignment
  const isConfirmed = displayAssignment?.handledBy != null
  const isUnassigned = !displayAssignment

  // Query for loading players (only when selection dialog is open)
  const { data: players = [], isLoading: loadingPlayers } = useQuery({
    queryKey: ["players", teamId],
    queryFn: () => getPlayers(teamId),
    enabled: selectionOpen && (!displayAssignment || !isConfirmed), // Only load when open and unconfirmed
  })

  const handleSelectPlayer = (playerName: string) => {
    if (assignment && assignment.playerName !== playerName) {
      setSelectionOpen(false)
      setConfirmDialog({
        open: true,
        message: (
          <>
            Vaihda pelaajavastuu <strong>{assignment.playerName}</strong> →{" "}
            <strong>{playerName}</strong>?
          </>
        ),
        onConfirm: () => mutation.mutate({ playerName, handledBy: null, confirmedBy: null }),
      })
      return
    }
    setSelectionOpen(false)
    mutation.mutate({ playerName, handledBy: null, confirmedBy: null })
  }

  const getDialogDefaultName = (type: "guardian" | "pool") => {
    if (!displayAssignment || displayAssignment.handledBy !== type) return ""
    return displayAssignment.confirmedBy ?? ""
  }

  const handleOpenDialog = (type: "guardian" | "pool") => {
    setSelectionOpen(false)
    setDialogType(type)
    setDialogOpen(true)
    setName(getDialogDefaultName(type))
    setPoolFound(displayAssignment?.handledBy === "pool" && !isPoolShiftOpen(displayAssignment))
  }

  const handleConfirm = () => {
    if (assignment) {
      if (dialogType === "guardian" && !name.trim()) return
      setDialogOpen(false)
      const { playerName } = assignment
      mutation.mutate(
        dialogType === "pool"
          ? {
              playerName,
              handledBy: "pool",
              confirmedBy: (poolFound && name.trim()) || null,
              poolTaken: poolFound,
            }
          : { playerName, handledBy: "guardian", confirmedBy: name.trim() }
      )
    }
  }

  const handleClear = () => {
    setSelectionOpen(false)
    setConfirmDialog({
      open: true,
      message: (
        <>
          Poista pelaajan <strong>{assignment?.playerName}</strong> toimitsijavastuu tästä
          ottelusta?
        </>
      ),
      onConfirm: () => mutation.mutate(null),
    })
  }

  const handleUnconfirm = () => {
    setSelectionOpen(false)
    if (!displayAssignment) return
    mutation.mutate({
      playerName: displayAssignment.playerName,
      handledBy: null,
      confirmedBy: null,
    })
  }

  // A free pool shift is not settled yet, so keep it amber like pending.
  const isPoolOpen = isPoolShiftOpen(displayAssignment)
  const isSettled = isConfirmed && !isPoolOpen
  // Green once the shift is settled, amber while still pending/unassigned.
  const statusColor = isSettled ? "success" : "warning"

  const getStatusLabel = () => {
    if (!displayAssignment?.handledBy) return "Valitse tekijä"
    if (displayAssignment.handledBy === "guardian") {
      return displayAssignment.confirmedBy
    }
    if (displayAssignment.confirmedBy) return `${displayAssignment.confirmedBy} (poolista)`
    // Same label free or taken, the color (amber / green) tells the state
    return "Poolista"
  }

  const getActionHeading = () => {
    if (isUnassigned) return "Valitse pelaaja"
    if (!isConfirmed) return "Valitse vuoron tekijä"
    return "Muokkaa toimitsijavuoroa"
  }

  const isBusy = mutation.isPending || isPropStale

  return (
    <>
      <Button
        variant="outlined"
        // A free pool shift goes straight to recording the pool's person, the most common next step
        onClick={() => (isPoolOpen ? handleOpenDialog("pool") : setSelectionOpen(true))}
        disabled={isBusy}
        startIcon={isBusy ? <CircularProgress size={20} color="inherit" /> : false}
        color={statusColor}
        data-testid={`official-button-${role}`}
        sx={{
          flex: 1,
          justifyContent: "flex-start",
          textAlign: "left",
          pl: 2,
          py: 2,
          ...(isUnassigned && {
            color: "text.secondary",
            borderColor: "text.secondary",
            "&:hover": {
              color: "text.primary",
              borderColor: "text.primary",
            },
          }),
        }}
      >
        <Stack
          sx={{
            alignItems: "flex-start",
            overflow: "hidden",
          }}
        >
          <Stack
            direction="row"
            spacing={1}
            sx={{
              alignItems: "center",
            }}
          >
            <Icon sx={{ verticalAlign: "middle" }} />
            <Typography>{label}</Typography>
          </Stack>
          <Stack
            direction="row"
            spacing={1}
            sx={{
              alignItems: "center",
              pt: 1,
            }}
          >
            <Typography sx={{ fontWeight: "bold" }} noWrap>
              {isBusy ? "Tallennetaan..." : displayAssignment?.playerName || "Valitse pelaaja..."}
            </Typography>
            {displayAssignment && !isBusy && (
              <Chip
                label={getStatusLabel()}
                size="small"
                color={statusColor}
                icon={isSettled ? <CheckCircleIcon /> : <HourglassEmptyIcon />}
              />
            )}
          </Stack>
        </Stack>
      </Button>

      <Dialog
        open={selectionOpen}
        onClose={() => setSelectionOpen(false)}
        data-testid={`official-menu-${role}`}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ px: 1.5, pt: 2.5, pb: 1.5 }}>
          <OfficialDialogHeader
            Icon={Icon}
            label={label}
            action={getActionHeading()}
            gameDivisionId={gameDivisionId}
            gameDate={gameDate}
            gameTime={gameTime}
            gameName={gameName}
            onClose={() => setSelectionOpen(false)}
          />
        </DialogTitle>
        <DialogContent dividers sx={{ px: 0, pt: 1, pb: 1.5 }}>
          <List disablePadding>
            {/* Confirmation options - only when player assigned but not yet confirmed */}
            {displayAssignment && !isConfirmed && (
              <ListItemButton
                key="guardian"
                onClick={() => handleOpenDialog("guardian")}
                data-testid="official-confirm-guardian"
              >
                <ListItemIcon>
                  <GroupIcon color="primary" />
                </ListItemIcon>
                <ListItemText>Huoltaja tekee vuoron</ListItemText>
              </ListItemButton>
            )}
            {displayAssignment && !isConfirmed && (
              <ListItemButton
                key="pool"
                onClick={() => handleOpenDialog("pool")}
                data-testid="official-confirm-pool"
              >
                <ListItemIcon>
                  <PersonIcon color="secondary" />
                </ListItemIcon>
                <ListItemText>Tekijä poolista</ListItemText>
              </ListItemButton>
            )}
            {displayAssignment?.handledBy === "guardian" && (
              <ListItemButton
                key="guardian-edit"
                onClick={() => handleOpenDialog("guardian")}
                data-testid="official-edit-guardian"
              >
                <ListItemIcon>
                  <GroupIcon color="primary" />
                </ListItemIcon>
                <ListItemText>Muokkaa vuoron tekijän nimeä</ListItemText>
              </ListItemButton>
            )}
            {displayAssignment?.handledBy === "pool" && (
              <ListItemButton
                key="pool-edit"
                onClick={() => handleOpenDialog("pool")}
                data-testid="official-edit-pool"
              >
                <ListItemIcon>
                  <PersonIcon color="secondary" />
                </ListItemIcon>
                <ListItemText>
                  {isPoolOpen ? "Kirjaa tekijä poolista" : "Vaihda tekijän nimi"}
                </ListItemText>
              </ListItemButton>
            )}
            {displayAssignment?.handledBy === "pool" && (
              <ListItemButton
                key="pool-to-guardian"
                onClick={() => handleOpenDialog("guardian")}
                data-testid="official-pool-to-guardian"
              >
                <ListItemIcon>
                  <GroupIcon color="primary" />
                </ListItemIcon>
                <ListItemText>Vaihda: huoltaja tekee vuoron</ListItemText>
              </ListItemButton>
            )}
            {displayAssignment && isConfirmed && (
              <ListItemButton
                key="unconfirm"
                onClick={handleUnconfirm}
                data-testid="official-unconfirm"
              >
                <ListItemIcon>
                  <HourglassEmptyIcon color="warning" />
                </ListItemIcon>
                <ListItemText>Poista vuoron tekijä</ListItemText>
              </ListItemButton>
            )}
            {/* Remove option - when player assigned */}
            {displayAssignment && (
              <ListItemButton key="clear" onClick={handleClear} data-testid="official-clear">
                <ListItemIcon>
                  <ClearIcon color="error" />
                </ListItemIcon>
                <ListItemText>Poista toimitsijavastuu</ListItemText>
              </ListItemButton>
            )}
          </List>
          {/* Player list - only when no assignment yet */}
          {!displayAssignment && (
            <PlayerPicker
              players={players}
              loading={loadingPlayers}
              playerStats={playerStats}
              onSelect={handleSelectPlayer}
            />
          )}
          {/* Change player list - hidden under accordion when unconfirmed */}
          {displayAssignment && !isConfirmed && (
            <Accordion
              disableGutters
              elevation={0}
              square
              slotProps={{ transition: { unmountOnExit: true } }}
              sx={{ backgroundColor: "transparent", borderTop: 1, borderColor: "divider" }}
            >
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Stack
                  direction="row"
                  spacing={1}
                  sx={{
                    alignItems: "center",
                  }}
                >
                  <SwapHorizIcon fontSize="small" color="action" />
                  <Typography variant="body2">Vaihda pelaajavastuu</Typography>
                </Stack>
              </AccordionSummary>
              <AccordionDetails sx={{ p: 0, pb: 1 }}>
                <PlayerPicker
                  players={players}
                  loading={loadingPlayers}
                  playerStats={playerStats}
                  onSelect={handleSelectPlayer}
                />
              </AccordionDetails>
            </Accordion>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        maxWidth="xs"
        fullWidth
        sx={topAlignedDialogSx}
      >
        <Box
          component="form"
          onSubmit={(event) => {
            event.preventDefault()
            if (dialogType === "guardian" && !name.trim()) return
            handleConfirm()
          }}
        >
          <DialogTitle sx={{ px: 3, pt: 2.5, pb: 1 }}>
            <OfficialDialogHeader
              Icon={Icon}
              label={label}
              action={dialogType === "guardian" ? "Huoltaja tekee vuoron" : "Juniori poolista"}
              gameDivisionId={gameDivisionId}
              gameDate={gameDate}
              gameTime={gameTime}
              gameName={gameName}
              onClose={() => setDialogOpen(false)}
            />
          </DialogTitle>
          <DialogContent>
            {dialogType === "guardian" ? (
              <Typography variant="body2">
                Huoltajan nimi joka hoitaa pelaajan <strong>{assignment?.playerName}</strong>{" "}
                toimitsijavuoron.
              </Typography>
            ) : (
              <>
                <Typography variant="body2" sx={{ mb: 1 }}>
                  Juniori poolista hoitaa pelaajan <strong>{assignment?.playerName}</strong>{" "}
                  toimitsijavuoron <strong>20&nbsp;€</strong> korvausta vastaan.
                </Typography>
                <Typography variant="body2">
                  Joukkueenjohtaja järjestää vuorolle tekijän ja huolehtii pelaajan vanhemman kanssa
                  maksun välittämisestä tekijälle.
                </Typography>
                {onAskPool && !poolFound && (
                  // Opens on top of this dialog; closing it returns here.
                  <Button
                    variant="outlined"
                    fullWidth
                    startIcon={<CampaignIcon />}
                    onClick={() => onAskPool(role)}
                    data-testid="official-ask-pool"
                    sx={{ mt: 2 }}
                  >
                    Kysy poolista
                  </Button>
                )}
              </>
            )}
            {dialogType === "pool" && (
              <FormControlLabel
                sx={{ display: "flex", mt: 1, alignItems: "flex-start" }}
                control={
                  <Checkbox checked={poolFound} onChange={(_, checked) => setPoolFound(checked)} />
                }
                label={
                  <Box sx={{ pt: 1 }}>
                    <Typography>Tekijä löytynyt</Typography>
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                      Valitse, kun tekijä on löytynyt.
                    </Typography>
                  </Box>
                }
              />
            )}
            {(dialogType === "guardian" || poolFound) && (
              <TextField
                autoFocus
                fullWidth
                label={dialogType === "guardian" ? "Huoltajan/vuoron tekijän nimi" : "Tekijän nimi"}
                value={name}
                onChange={(e) => setName(e.target.value)}
                size="small"
                slotProps={{ htmlInput: { "data-testid": "official-confirm-input" } }}
                sx={{ mt: 2 }}
              />
            )}
          </DialogContent>
          <DialogActions>
            {dialogType === "pool" && (
              <Button
                onClick={() => {
                  setDialogOpen(false)
                  setSelectionOpen(true)
                }}
                data-testid="official-more-options"
                sx={{ mr: "auto" }}
              >
                Muut valinnat
              </Button>
            )}
            <Button
              type="submit"
              variant="contained"
              disabled={dialogType === "guardian" && !name.trim()}
              data-testid="official-confirm-submit"
            >
              Tallenna
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog
        open={confirmDialog.open}
        onClose={() => setConfirmDialog((prev) => ({ ...prev, open: false }))}
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-description"
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle id="confirm-dialog-title" sx={{ pb: 1.5 }}>
          <OfficialDialogHeader
            Icon={Icon}
            label={label}
            gameDivisionId={gameDivisionId}
            gameDate={gameDate}
            gameTime={gameTime}
            gameName={gameName}
          />
        </DialogTitle>
        <DialogContent dividers>
          <DialogContentText id="confirm-dialog-description">
            {confirmDialog.message}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDialog((prev) => ({ ...prev, open: false }))}>
            Peruuta
          </Button>
          <Button
            onClick={() => {
              confirmDialog.onConfirm()
              setConfirmDialog((prev) => ({ ...prev, open: false }))
            }}
            color="error"
            autoFocus
          >
            Kyllä
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={!!errorMessage}
        autoHideDuration={4000}
        onClose={() => setErrorMessage(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert onClose={() => setErrorMessage(null)} severity="error" variant="filled">
          {errorMessage}
        </Alert>
      </Snackbar>
    </>
  )
}
