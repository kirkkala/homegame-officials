"use client"

import {
  Add as AddIcon,
  Close as CloseIcon,
  DeleteForever as DeleteForeverIcon,
  DeleteOutlined as DeleteOutlineIcon,
  EditOutlined as EditOutlinedIcon,
  ExpandMore as ExpandMoreIcon,
  Groups as GroupsIcon,
  HelpOutlineOutlined as HelpIcon,
  Settings as SettingsIcon,
  UploadFile as UploadFileIcon,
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
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  IconButton,
  InputLabel,
  Link,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Stack,
  Switch,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from "@mui/material"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import NextLink from "next/link"
import { useSession } from "next-auth/react"
import { type InputHTMLAttributes, useCallback, useEffect, useRef, useState } from "react"
import { CreateTeamButton } from "@/components/create-team-button"
import { Footer } from "@/components/footer"
import { MainHeader } from "@/components/header"
import { SeasonSelect } from "@/components/season-select"
import { useTeam } from "@/components/team-context"
import { TeamSelector } from "@/components/team-selector"
import { type ParsedGame, parseExcelFile } from "@/lib/excel-parser"
import {
  addTeamManager,
  clearAllGames,
  deleteGame,
  deletePlayer,
  getGames,
  getPlayers,
  getTeamManagers,
  removeTeamManager,
  saveGames,
  savePlayer,
  updateGameDetails,
  updateGameHomeStatus,
  updateTeamSettings,
} from "@/lib/storage"
import { currentHalfSeason, formatDate, halfSeasonLabel, halfSeasonOf } from "@/lib/utils"

type GameRow = {
  key: string
  division: string
  homeTeam: string
  awayTeam: string
  date: string
  time: string
  location: string
  isHomeGame: boolean
}

const PageLayout = ({ children }: { subtitle: string; children: React.ReactNode }) => (
  <Box
    sx={{
      minHeight: "100vh",
      bgcolor: "background.default",
      display: "flex",
      flexDirection: "column",
    }}
  >
    <MainHeader />
    <Container maxWidth="md" sx={{ py: 4, flex: 1 }}>
      {children}
    </Container>
    <Footer />
  </Box>
)

function GamesTable({
  games,
  onToggleHomeGame,
  onEdit,
  onDelete,
  testIdPrefix,
}: {
  games: GameRow[]
  onToggleHomeGame: (key: string, isHomeGame: boolean) => void
  onEdit?: (key: string) => void
  onDelete?: (key: string) => void
  testIdPrefix?: string
}) {
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell padding="checkbox">Koti</TableCell>
            <TableCell>Sarja</TableCell>
            <TableCell>Ottelu</TableCell>
            <TableCell>Aika</TableCell>
            <TableCell>Paikka</TableCell>
            {onEdit && <TableCell padding="checkbox" />}
            {onDelete && <TableCell padding="checkbox" />}
          </TableRow>
        </TableHead>
        <TableBody>
          {games.map((game) => (
            <TableRow
              key={game.key}
              hover
              data-testid={testIdPrefix ? `${testIdPrefix}-row-${game.key}` : undefined}
              onClick={() => onToggleHomeGame(game.key, !game.isHomeGame)}
              selected={game.isHomeGame}
              sx={{
                cursor: "pointer",
                transition: "background-color 0.15s ease-in-out",
              }}
            >
              <TableCell padding="checkbox">
                <Checkbox
                  checked={game.isHomeGame}
                  color="success"
                  slotProps={{
                    input: {
                      "data-testid": testIdPrefix
                        ? `${testIdPrefix}-home-toggle-${game.key}`
                        : undefined,
                    } as InputHTMLAttributes<HTMLInputElement>,
                  }}
                  onClick={(e) => e.stopPropagation()}
                  onChange={() => onToggleHomeGame(game.key, !game.isHomeGame)}
                />
              </TableCell>
              <TableCell sx={{ textWrap: "nowrap", textAlign: "right" }}>{game.division}</TableCell>
              <TableCell>
                <Typography variant="body2">
                  {game.homeTeam} — {game.awayTeam}
                </Typography>
              </TableCell>
              <TableCell sx={{ textWrap: "nowrap" }}>
                {game.date} {game.time}
              </TableCell>
              <TableCell>{game.location}</TableCell>
              {onEdit && (
                <TableCell padding="checkbox" sx={{ p: 0 }}>
                  <IconButton
                    data-testid={testIdPrefix ? `${testIdPrefix}-edit-${game.key}` : undefined}
                    onClick={(e) => {
                      e.stopPropagation()
                      onEdit(game.key)
                    }}
                    sx={{ opacity: 0.6, "&:hover": { opacity: 1 } }}
                  >
                    <EditOutlinedIcon fontSize="small" />
                  </IconButton>
                </TableCell>
              )}
              {onDelete && (
                <TableCell padding="checkbox">
                  <IconButton
                    data-testid={testIdPrefix ? `${testIdPrefix}-delete-${game.key}` : undefined}
                    onClick={(e) => {
                      e.stopPropagation()
                      onDelete(game.key)
                    }}
                    sx={{ opacity: 0.5, "&:hover": { opacity: 1, color: "error.main" } }}
                  >
                    <DeleteOutlineIcon fontSize="small" />
                  </IconButton>
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

export default function HallintaPage() {
  const queryClient = useQueryClient()
  const { selectedTeam, isLoading: teamLoading, deleteTeam, refreshTeams } = useTeam()
  const { data: session, status } = useSession()
  const user = session?.user
  const authLoading = status === "loading"
  const userEmail = user?.email ?? ""
  const isAdmin = !!user?.isAdmin
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [parsedGames, setParsedGames] = useState<ParsedGame[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const [snackbar, setSnackbar] = useState<{
    type: "success" | "error" | "info"
    message: string
  } | null>(null)
  const [playerNames, setPlayerNames] = useState("")
  const [managerEmail, setManagerEmail] = useState("")
  const [activeTab, setActiveTab] = useState(0)
  const [importExpanded, setImportExpanded] = useState(false)
  const [pickedSeason, setPickedSeason] = useState<string | null>(null)
  const [adminEmail, setAdminEmail] = useState<string | null>(null)
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean
    title?: string
    message: string
    onConfirm: () => void
  }>({ open: false, message: "", onConfirm: () => {} })
  const [deleteTeamDialog, setDeleteTeamDialog] = useState<{
    open: boolean
    teamName: string
    confirmInput: string
  }>({ open: false, teamName: "", confirmInput: "" })
  const [editDialog, setEditDialog] = useState<{
    open: boolean
    mode: "edit" | "add"
    gameId: string
    division: string
    homeTeam: string
    awayTeam: string
    date: string
    time: string
    location: string
    isHomeGame: boolean
    dateLabel: string
  }>({
    open: false,
    mode: "edit",
    gameId: "",
    division: "",
    homeTeam: "",
    awayTeam: "",
    date: "",
    time: "",
    location: "",
    isHomeGame: true,
    dateLabel: "",
  })

  useEffect(() => {
    let isMounted = true
    const loadAdminEmail = async () => {
      try {
        const response = await fetch("/api/admin-email")
        if (!response.ok) return
        const data = (await response.json()) as { email?: string | null }
        if (isMounted) setAdminEmail(data.email ?? null)
      } catch {
        // Silent: admin email is optional for the UI
      }
    }

    loadAdminEmail()
    return () => {
      isMounted = false
    }
  }, [])

  const renderEditField = (
    label: string,
    value: string,
    onChange: (value: string) => void,
    testId: string,
    options?: { type?: "text" | "time" | "date"; flex?: number }
  ) => (
    <TextField
      label={label}
      type={options?.type}
      size="small"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      slotProps={{
        inputLabel:
          options?.type === "time" || options?.type === "date" ? { shrink: true } : undefined,
        htmlInput: { "data-testid": testId },
      }}
      sx={{
        flex: options?.flex ?? 1,
        ...(options?.type === "time" && { flex: "0 0 auto", width: "9.5rem" }),
        ...(options?.type === "date" && { minWidth: "10.5rem" }),
      }}
    />
  )

  // Queries
  const { data: existingGames = [] } = useQuery({
    queryKey: ["games", selectedTeam?.id],
    queryFn: () => getGames(selectedTeam!.id),
    enabled: !!selectedTeam,
  })

  // Games are managed one half season (syksy / kevät) at a time: the ongoing one by default,
  // else the latest one
  const gameSeasons = [...new Set(existingGames.map((game) => halfSeasonOf(game.date)))].sort()
  const defaultSeason = gameSeasons.includes(currentHalfSeason())
    ? currentHalfSeason()
    : gameSeasons.at(-1)
  const selectedSeason =
    pickedSeason !== null && gameSeasons.includes(pickedSeason) ? pickedSeason : defaultSeason
  const hasManySeasons = gameSeasons.length > 1
  const seasonGames = existingGames.filter((game) => halfSeasonOf(game.date) === selectedSeason)

  const { data: players = [], isLoading: playersLoading } = useQuery({
    queryKey: ["players", selectedTeam?.id],
    queryFn: () => getPlayers(selectedTeam!.id),
    enabled: !!selectedTeam,
  })

  const { data: managers = [], isLoading: managersLoading } = useQuery({
    queryKey: ["team-managers", selectedTeam?.id],
    queryFn: () => getTeamManagers(selectedTeam!.id),
    enabled: !!selectedTeam,
  })

  // Mutations
  const importMutation = useMutation({
    mutationFn: async () => {
      const saved = await saveGames(
        parsedGames.map((g) => ({
          divisionId: g.division,
          homeTeam: g.homeTeam,
          awayTeam: g.awayTeam,
          isHomeGame: g.isHomeGame,
          date: g.date,
          time: g.time,
          location: g.location,
        })),
        selectedTeam!.id
      )
      return { saved, total: parsedGames.length }
    },
    onSuccess: ({ saved, total }) => {
      const skipped = total - saved.length
      const homeGamesCount = saved.filter((g) => g.isHomeGame).length
      setSnackbar({
        type: "success",
        message: `Tuotu ${saved.length} ottelua, (${homeGamesCount} kotipeliä)!${skipped > 0 ? ` (${skipped} duplikaattia ohitettu)` : ""}`,
      })
      setParsedGames([])
      // Show the games that were just imported, e.g. kevät games imported in December
      if (saved[0]) setPickedSeason(halfSeasonOf(saved[0].date))
      queryClient.invalidateQueries({ queryKey: ["games", selectedTeam?.id] })
    },
    onError: () => {
      setSnackbar({ type: "error", message: "Otteluiden tuonti epäonnistui" })
    },
  })

  const clearGamesMutation = useMutation({
    mutationFn: (halfSeason: string) => clearAllGames(selectedTeam!.id, halfSeason),
    onSuccess: () => {
      setSnackbar({ type: "info", message: "Ottelut poistettu" })
      queryClient.invalidateQueries({ queryKey: ["games", selectedTeam?.id] })
    },
    onError: () => {
      setSnackbar({ type: "error", message: "Otteluiden poisto epäonnistui" })
    },
  })

  const toggleHomeGameMutation = useMutation({
    mutationFn: ({ gameId, isHomeGame }: { gameId: string; isHomeGame: boolean }) =>
      updateGameHomeStatus(gameId, isHomeGame),
    onMutate: async ({ gameId, isHomeGame }) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ["games", selectedTeam?.id] })
      // Optimistically update
      queryClient.setQueryData(["games", selectedTeam?.id], (old: typeof existingGames) =>
        old?.map((g) => (g.id === gameId ? { ...g, isHomeGame } : g))
      )
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["games", selectedTeam?.id] })
    },
    onError: () => {
      setSnackbar({ type: "error", message: "Tallentaminen epäonnistui" })
    },
  })

  const updateGameDetailsMutation = useMutation({
    mutationFn: (updates: {
      gameId: string
      divisionId: string
      homeTeam: string
      awayTeam: string
      date: string
      time: string
      location: string
    }) =>
      updateGameDetails(updates.gameId, {
        divisionId: updates.divisionId,
        homeTeam: updates.homeTeam,
        awayTeam: updates.awayTeam,
        date: updates.date,
        time: updates.time,
        location: updates.location,
      }),
    onSuccess: () => {
      setSnackbar({ type: "success", message: "Ottelu päivitetty" })
      setEditDialog((prev) => ({ ...prev, open: false }))
      queryClient.invalidateQueries({ queryKey: ["games", selectedTeam?.id] })
    },
    onError: () => {
      setSnackbar({ type: "error", message: "Ottelun päivitys epäonnistui" })
    },
  })

  const deleteGameMutation = useMutation({
    mutationFn: (gameId: string) => deleteGame(gameId),
    onSuccess: () => {
      setSnackbar({ type: "success", message: "Ottelu poistettu" })
      queryClient.invalidateQueries({ queryKey: ["games", selectedTeam?.id] })
    },
    onError: () => {
      setSnackbar({ type: "error", message: "Ottelun poistaminen epäonnistui" })
    },
  })

  const addPlayersMutation = useMutation({
    mutationFn: async (names: string[]) => {
      const existingNames = new Set(players.map((p) => p.name.toLowerCase()))
      const newNames = names.filter((n) => !existingNames.has(n.toLowerCase()))
      const newPlayers = []
      for (const name of newNames) {
        newPlayers.push(await savePlayer(name, selectedTeam!.id))
      }
      return { added: newPlayers.length, skipped: names.length - newPlayers.length }
    },
    onSuccess: ({ added, skipped }) => {
      setPlayerNames("")
      if (added > 0) {
        setSnackbar({
          type: "success",
          message: `Lisätty ${added} pelaajaa${skipped > 0 ? ` (${skipped} duplikaattia ohitettu)` : ""}`,
        })
      }
      queryClient.invalidateQueries({ queryKey: ["players", selectedTeam?.id] })
    },
    onError: () => {
      setSnackbar({ type: "error", message: "Pelaajien lisääminen epäonnistui" })
    },
  })

  const deletePlayerMutation = useMutation({
    mutationFn: (id: string) => deletePlayer(id),
    onSuccess: () => {
      setSnackbar({ type: "success", message: "Pelaaja poistettu" })
      queryClient.invalidateQueries({ queryKey: ["players", selectedTeam?.id] })
    },
    onError: () => {
      setSnackbar({ type: "error", message: "Pelaajan poistaminen epäonnistui" })
    },
  })

  const addManagerMutation = useMutation({
    mutationFn: (email: string) => addTeamManager(selectedTeam!.id, email),
    onSuccess: () => {
      setManagerEmail("")
      queryClient.invalidateQueries({ queryKey: ["team-managers", selectedTeam?.id] })
      setSnackbar({ type: "success", message: "Käyttäjä lisätty" })
    },
    onError: (error) => {
      setSnackbar({
        type: "error",
        message: error instanceof Error ? error.message : "Käyttäjän lisääminen epäonnistui",
      })
    },
  })

  const removeManagerMutation = useMutation({
    mutationFn: (email: string) => removeTeamManager(selectedTeam!.id, email),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["team-managers", selectedTeam?.id] })
      setSnackbar({ type: "info", message: "Käyttäjä poistettu" })
    },
    onError: (error) => {
      setSnackbar({
        type: "error",
        message: error instanceof Error ? error.message : "Käyttäjän poisto epäonnistui",
      })
    },
  })

  const updateFirstAidMutation = useMutation({
    mutationFn: (settings: { firstAidBagsEnabled: boolean; firstAidBagCount: number }) =>
      updateTeamSettings(selectedTeam!.id, settings),
    onSuccess: () => {
      refreshTeams()
      setSnackbar({ type: "success", message: "Ensiapulaukkuseurannan asetus päivitetty" })
    },
    onError: () => {
      setSnackbar({ type: "error", message: "Asetusten päivitys epäonnistui" })
    },
  })

  // null = not edited, show the saved name
  const [teamNameInput, setTeamNameInput] = useState<{ teamId: string; value: string } | null>(null)
  const teamNameValue =
    teamNameInput && teamNameInput.teamId === selectedTeam?.id
      ? teamNameInput.value
      : (selectedTeam?.name ?? "")
  const teamNameChanged = !!teamNameValue.trim() && teamNameValue.trim() !== selectedTeam?.name

  const updateTeamNameMutation = useMutation({
    mutationFn: (name: string) => updateTeamSettings(selectedTeam!.id, { name }),
    onSuccess: async () => {
      await refreshTeams()
      setTeamNameInput(null)
      setSnackbar({ type: "success", message: "Joukkueen nimi päivitetty" })
    },
    onError: () => {
      setSnackbar({ type: "error", message: "Nimen päivitys epäonnistui" })
    },
  })

  const updateShotClockMutation = useMutation({
    mutationFn: (shotClockEnabled: boolean) =>
      updateTeamSettings(selectedTeam!.id, { shotClockEnabled }),
    onSuccess: () => {
      refreshTeams()
      setSnackbar({ type: "success", message: "Toimitsija-asetukset päivitetty" })
    },
    onError: () => {
      setSnackbar({ type: "error", message: "Asetusten päivitys epäonnistui" })
    },
  })

  const addManualGameMutation = useMutation({
    mutationFn: () =>
      saveGames(
        [
          {
            divisionId: editDialog.division.trim(),
            homeTeam: editDialog.homeTeam.trim(),
            awayTeam: editDialog.awayTeam.trim(),
            date: editDialog.date.trim(),
            time: editDialog.time.trim(),
            location: editDialog.location.trim(),
            isHomeGame: editDialog.isHomeGame,
          },
        ],
        selectedTeam!.id
      ),
    onSuccess: (saved) => {
      if (saved.length > 0) {
        setSnackbar({ type: "success", message: "Ottelu lisätty!" })
        setEditDialog({
          open: false,
          mode: "add",
          gameId: "",
          division: "",
          homeTeam: "",
          awayTeam: "",
          date: "",
          time: "",
          location: "",
          isHomeGame: true,
          dateLabel: "",
        })
        queryClient.invalidateQueries({ queryKey: ["games", selectedTeam?.id] })
      }
    },
    onError: () => {
      setSnackbar({ type: "error", message: "Ottelun lisäys epäonnistui" })
    },
  })

  const deleteTeamMutation = useMutation({
    mutationFn: () => deleteTeam(selectedTeam!.id),
    onSuccess: () => {
      setSnackbar({ type: "info", message: "Joukkue poistettu" })
    },
    onError: () => {
      setSnackbar({ type: "error", message: "Joukkueen poistaminen epäonnistui" })
    },
  })

  const handleFile = useCallback(async (file: File) => {
    if (!file.name.endsWith(".xlsx") && !file.name.endsWith(".xls")) {
      setSnackbar({ type: "error", message: "Valitse Excel-tiedosto (.xlsx tai .xls)" })
      return
    }
    const arrayBuffer = await file.arrayBuffer()
    const parsed = await parseExcelFile(arrayBuffer)
    setParsedGames(parsed)
    if (parsed.length === 0) {
      setSnackbar({ type: "info", message: "Lisätystä tiedostosta ei löytynyt tuotavia otteluita" })
      return
    }
    setSnackbar(null)
  }, [])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setIsDragging(false)
      if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0])
    },
    [handleFile]
  )

  const handleToggleHomeGame = useCallback((index: number) => {
    setParsedGames((prev) =>
      prev.map((g, i) => (i === index ? { ...g, isHomeGame: !g.isHomeGame } : g))
    )
  }, [])

  const handleCancelImport = useCallback(() => {
    setParsedGames([])
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }, [])

  const openConfirmDialog = useCallback(
    (message: string, onConfirm: () => void, title?: string) => {
      setConfirmDialog({ open: true, message, onConfirm, title })
    },
    []
  )

  const closeConfirmDialog = useCallback(() => {
    setConfirmDialog((prev) => ({ ...prev, open: false }))
  }, [])

  const handleDeleteGame = useCallback(
    (gameId: string) => {
      const game = existingGames.find((g) => g.id === gameId)
      if (!game) return
      openConfirmDialog(`Poistetaanko ${game.homeTeam} vs ${game.awayTeam}?`, () =>
        deleteGameMutation.mutate(gameId)
      )
    },
    [existingGames, deleteGameMutation, openConfirmDialog]
  )

  const handleOpenEditGame = useCallback(
    (gameId: string) => {
      const game = existingGames.find((g) => g.id === gameId)
      if (!game) return
      setEditDialog({
        open: true,
        mode: "edit",
        gameId: game.id,
        division: game.divisionId,
        homeTeam: game.homeTeam,
        awayTeam: game.awayTeam,
        date: game.date,
        time: game.time,
        location: game.location,
        isHomeGame: game.isHomeGame,
        dateLabel: formatDate(game.date),
      })
    },
    [existingGames]
  )

  const handleOpenAddGame = useCallback(() => {
    setEditDialog({
      open: true,
      mode: "add",
      gameId: "",
      division: "",
      homeTeam: "",
      awayTeam: "",
      date: "",
      time: "",
      location: "",
      isHomeGame: true,
      dateLabel: "",
    })
  }, [])

  const handleCloseEditDialog = useCallback(() => {
    setEditDialog((prev) => ({ ...prev, open: false }))
  }, [])

  const handleSaveEditGame = useCallback(() => {
    if (!editDialog.gameId) return
    updateGameDetailsMutation.mutate({
      gameId: editDialog.gameId,
      divisionId: editDialog.division.trim(),
      homeTeam: editDialog.homeTeam.trim(),
      awayTeam: editDialog.awayTeam.trim(),
      date: editDialog.date.trim(),
      time: editDialog.time.trim(),
      location: editDialog.location.trim(),
    })
  }, [editDialog, updateGameDetailsMutation])

  const handleAddPlayers = useCallback(
    (e: React.SubmitEvent) => {
      e.preventDefault()
      const names = playerNames
        .split("\n")
        .map((n) => n.trim())
        .filter(Boolean)
      if (names.length === 0) return
      addPlayersMutation.mutate(names)
    },
    [playerNames, addPlayersMutation]
  )

  const handleAddManager = useCallback(
    (event: React.SubmitEvent) => {
      event.preventDefault()
      if (!managerEmail.trim()) return
      addManagerMutation.mutate(managerEmail.trim())
    },
    [managerEmail, addManagerMutation]
  )

  const handleDeletePlayer = useCallback(
    (id: string) => {
      const player = players.find((p) => p.id === id)
      if (!player) return
      openConfirmDialog(`Haluatko varmasti poistaa pelaajan ${player.name}?`, () =>
        deletePlayerMutation.mutate(id)
      )
    },
    [players, deletePlayerMutation, openConfirmDialog]
  )

  const handleDeleteTeam = useCallback(() => {
    if (!selectedTeam) return
    setDeleteTeamDialog({ open: true, teamName: selectedTeam.name, confirmInput: "" })
  }, [selectedTeam])

  const closeDeleteTeamDialog = useCallback(() => {
    setDeleteTeamDialog((prev) => ({ ...prev, open: false, confirmInput: "" }))
  }, [])

  const handleConfirmDeleteTeam = useCallback(() => {
    if (deleteTeamDialog.confirmInput !== deleteTeamDialog.teamName) return
    deleteTeamMutation.mutate()
    closeDeleteTeamDialog()
  }, [
    deleteTeamDialog.confirmInput,
    deleteTeamDialog.teamName,
    deleteTeamMutation,
    closeDeleteTeamDialog,
  ])

  const handleClearAll = useCallback(() => {
    if (selectedSeason === undefined) return
    openConfirmDialog(
      `Haluatko varmasti poistaa kaikki ottelut (${halfSeasonLabel(selectedSeason)})?${
        hasManySeasons ? " Muiden kausien ottelut säilyvät." : ""
      }`,
      () => clearGamesMutation.mutate(selectedSeason)
    )
  }, [clearGamesMutation, openConfirmDialog, selectedSeason, hasManySeasons])

  const canSaveEditGame =
    editDialog.homeTeam.trim().length > 0 &&
    editDialog.awayTeam.trim().length > 0 &&
    editDialog.date.trim().length > 0 &&
    editDialog.time.trim().length > 0

  let subtitle = "Pelaajat ja otteluiden tuonti"
  const shouldExpandImport = parsedGames.length > 0 || existingGames.length === 0
  let content: React.ReactNode

  const adminZoneLink = !authLoading && isAdmin && (
    <Button
      component={NextLink}
      href="/hallinta/admin"
      size="small"
      variant="text"
      startIcon={<SettingsIcon />}
      data-testid="admin-zone-button"
      sx={{
        textTransform: "none",
        color: "text.secondary",
        "&:hover": { bgcolor: "transparent", color: "text.primary" },
      }}
    >
      Admin zone
    </Button>
  )

  if (authLoading) {
    content = (
      <Stack
        sx={{
          alignItems: "center",
          py: 8,
        }}
      >
        <CircularProgress />
      </Stack>
    )
  } else if (!user) {
    content = (
      <Stack
        sx={{
          alignItems: "center",
          py: 8,
        }}
      >
        <Typography>Joukkueenjohtajan hallintapaneeli, vain kirjautuneille käyttäjille.</Typography>
        <Button component={NextLink} href="/">
          Siirry etusivulle
        </Button>
      </Stack>
    )
  } else if (teamLoading) {
    content = (
      <Stack
        sx={{
          alignItems: "center",
          py: 8,
        }}
      >
        <CircularProgress />
      </Stack>
    )
  } else if (!selectedTeam) {
    content = (
      <Stack
        sx={{
          alignItems: "center",
          py: 8,
        }}
      >
        <GroupsIcon sx={{ fontSize: 64, color: "text.secondary", mb: 2 }} />
        <Typography variant="h5" gutterBottom>
          Valitse tai luo joukkue
        </Typography>
        <Typography
          sx={{
            color: "text.secondary",
            mb: 3,
            textAlign: "center",
          }}
        >
          Joukkueenjohtaja luo joukkueen ja lisää pelaajat sekä kotipelit.
        </Typography>
        <TeamSelector />
        <Button
          component={NextLink}
          href="/kayttoohjeet"
          size="small"
          startIcon={<HelpIcon />}
          sx={{ mt: 4, color: "text.secondary" }}
        >
          Käyttöohjeet
        </Button>
      </Stack>
    )
  } else {
    subtitle = selectedTeam.name
    content = (
      <Stack
        sx={{
          gap: 3,
        }}
      >
        {(() => {
          const tabKeys = ["general", "players", "games"]
          const currentKey = tabKeys[activeTab] ?? "general"
          return (
            <>
              <Tabs
                value={activeTab}
                onChange={(_, value) => setActiveTab(value)}
                variant="scrollable"
                allowScrollButtonsMobile
                aria-label="Hallinnan välilehdet"
                sx={{ borderBottom: 1, borderColor: "divider" }}
              >
                <Tab label="Joukkueen asetukset" data-testid="general-tab" />
                <Tab label={`Pelaajat (${players.length})`} data-testid="players-tab" />
                <Tab label={`Ottelut (${existingGames.length})`} data-testid="games-tab" />
              </Tabs>

              {currentKey === "general" && (
                <Stack
                  sx={{
                    gap: 3,
                  }}
                >
                  <Stack
                    sx={{
                      gap: 2,
                    }}
                  >
                    <Typography component="h2" variant="h5">
                      {selectedTeam.name} joukkueen asetukset
                    </Typography>
                    <Box>
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ mb: 2 }}
                        data-testid="team-slug"
                      >
                        Tunniste (ID):{" "}
                        <Box component="code" sx={{ color: "text.primary" }}>
                          {selectedTeam.slug ?? selectedTeam.id}
                        </Box>
                      </Typography>
                      <Stack direction="row" sx={{ gap: 1, alignItems: "flex-start" }}>
                        <TextField
                          size="small"
                          sx={{ flexGrow: 1, maxWidth: 480 }}
                          value={teamNameValue}
                          label="Joukkueen nimi"
                          helperText="Sovelluksessa näytettävä joukkueen nimi. HNMKY-etuliitettä ei tarvita."
                          onChange={(e) =>
                            setTeamNameInput({ teamId: selectedTeam.id, value: e.target.value })
                          }
                          slotProps={{
                            htmlInput: {
                              maxLength: 100,
                              "aria-label": "Joukkueen nimi",
                              "data-testid": "team-name-input",
                            },
                          }}
                        />
                        <Button
                          variant="contained"
                          disabled={!teamNameChanged || updateTeamNameMutation.isPending}
                          onClick={() => updateTeamNameMutation.mutate(teamNameValue.trim())}
                          data-testid="team-name-save"
                        >
                          Tallenna
                        </Button>
                      </Stack>
                    </Box>
                    <Box>
                      <Typography component="h3" variant="h6" gutterBottom>
                        Ensiapulaukut
                      </Typography>
                      <FormControlLabel
                        control={
                          <Switch
                            checked={!!selectedTeam.firstAidBagsEnabled}
                            onChange={(_, checked) =>
                              updateFirstAidMutation.mutate({
                                firstAidBagsEnabled: checked,
                                firstAidBagCount: Math.min(
                                  6,
                                  Math.max(
                                    1,
                                    parseInt(selectedTeam.firstAidBagCount ?? "3", 10) || 3
                                  )
                                ),
                              })
                            }
                            disabled={updateFirstAidMutation.isPending}
                          />
                        }
                        label="Ensiapulaukkujen seuranta"
                      />
                      {selectedTeam.firstAidBagsEnabled && (
                        <Box sx={{ mt: 2 }}>
                          <FormControl
                            size="small"
                            sx={{ minWidth: 120 }}
                            data-testid="firstaid-bag-count"
                          >
                            <InputLabel id="firstaid-bag-count-label">Laukkujen määrä</InputLabel>
                            <Select
                              sx={{ maxWidth: 120 }}
                              labelId="firstaid-bag-count-label"
                              label="Laukkujen määrä"
                              value={selectedTeam.firstAidBagCount ?? "3"}
                              onChange={(e) => {
                                const n = parseInt(e.target.value as string, 10)
                                if (Number.isInteger(n) && n >= 1 && n <= 6) {
                                  updateFirstAidMutation.mutate({
                                    firstAidBagsEnabled: true,
                                    firstAidBagCount: n,
                                  })
                                }
                              }}
                            >
                              {[1, 2, 3, 4, 5, 6].map((n) => (
                                <MenuItem key={n} value={String(n)}>
                                  {n}
                                </MenuItem>
                              ))}
                            </Select>
                          </FormControl>
                        </Box>
                      )}
                    </Box>

                    <Box>
                      <Typography component="h3" variant="h6" gutterBottom>
                        Toimitsijat
                      </Typography>
                      <FormControlLabel
                        control={
                          <Switch
                            checked={!!selectedTeam.shotClockEnabled}
                            onChange={(_, checked) => updateShotClockMutation.mutate(checked)}
                            disabled={updateShotClockMutation.isPending}
                          />
                        }
                        label="24 sekunnin kello (hyökkäysaika)"
                      />
                      <Typography
                        variant="body2"
                        sx={{
                          color: "text.secondary",
                        }}
                      >
                        Asetus lisää 24 sekunnin hyökkäyskellon toimitsijavalinnan otteluille.
                        <br />
                        Hyökkäysaika tarvitaan U14 I div. SM karsintoihin sekä vanhempien
                        ikäluokkien sarjoissa.
                      </Typography>
                    </Box>

                    <Divider sx={{ my: 2 }} />

                    <Box>
                      <Typography component="h3" variant="h6" gutterBottom>
                        Joukkueen pääkäyttäjät
                      </Typography>
                      <Typography
                        variant="body2"
                        sx={{
                          color: "text.secondary",
                        }}
                      >
                        Käyttäjät, jotka voivat hallita tämän joukkueen otteluita ja pelaajia.
                        {adminEmail
                          ? ` Järjestelmän pääkäyttäjä ${adminEmail} voi hallita kaikkia joukkueita.`
                          : " Järjestelmän pääkäyttäjä voi hallita kaikkia joukkueita."}
                      </Typography>
                    </Box>
                    {managersLoading ? (
                      <Stack
                        sx={{
                          alignItems: "center",
                          py: 2,
                        }}
                      >
                        <CircularProgress size={24} />
                      </Stack>
                    ) : (
                      <Stack
                        direction="row"
                        sx={{
                          flexWrap: "wrap",
                          gap: 1,
                        }}
                      >
                        {managers.map((manager) => {
                          const isSelf = manager.email === userEmail
                          const canRemove = !isSelf
                          return (
                            <Chip
                              key={manager.id}
                              label={manager.email}
                              onDelete={
                                canRemove
                                  ? () => removeManagerMutation.mutate(manager.email)
                                  : undefined
                              }
                              deleteIcon={canRemove ? <CloseIcon /> : undefined}
                            />
                          )
                        })}
                      </Stack>
                    )}
                    <Box component="form" onSubmit={handleAddManager}>
                      <Stack
                        direction={{ xs: "column", sm: "row" }}
                        sx={{
                          gap: 2,
                          alignItems: "center",
                        }}
                      >
                        <TextField
                          fullWidth
                          size="small"
                          label="Lisää käyttäjä sähköpostilla"
                          type="email"
                          value={managerEmail}
                          onChange={(e) => setManagerEmail(e.target.value)}
                        />
                        <Button
                          type="submit"
                          variant="contained"
                          size="small"
                          disabled={addManagerMutation.isPending}
                        >
                          Lisää
                        </Button>
                      </Stack>
                    </Box>
                  </Stack>

                  <Box sx={{ mt: 3, pt: 2, borderTop: 1, borderColor: "divider" }}>
                    <Typography component="h3" variant="h6" gutterBottom>
                      Danger zone
                    </Typography>
                    <Typography
                      variant="body2"
                      sx={{
                        color: "text.secondary",
                      }}
                    >
                      Poista joukkue applikaatiosta. Toimintoa ei voi perua, kaikki joukkueen tiedot
                      poistetaan pysyvästi.
                    </Typography>
                    <Button
                      color="error"
                      variant="contained"
                      startIcon={<DeleteForeverIcon />}
                      onClick={handleDeleteTeam}
                      disabled={deleteTeamMutation.isPending}
                      sx={{ mt: 2 }}
                    >
                      Poista joukkue
                    </Button>
                  </Box>
                </Stack>
              )}

              {currentKey === "players" && (
                <Stack
                  sx={{
                    gap: 2,
                  }}
                >
                  <Typography component="h2" variant="h5">
                    {selectedTeam.name} joukkueen pelaajat ({players.length})
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{
                      color: "text.secondary",
                    }}
                  >
                    Lisää uudet pelaajat tekstikenttään yksi per rivi.{" "}
                    <strong>Tietosuojan vuoksi käytä vain etu- tai lempinimiä</strong>!
                    {!playersLoading && players.length === 0 && (
                      <>
                        {" "}
                        <br />
                        <br />
                        Saat pelaajalistan helpoiten MyClubin jäsenlistauksesta suodattamalla
                        pelkästään pelaajat, vie nimet tiedostoon ja kopioi rivit tekstikenttään.
                      </>
                    )}
                  </Typography>
                  {players.length > 0 && (
                    <Typography
                      variant="body2"
                      sx={{
                        color: "text.secondary",
                      }}
                    >
                      Voit poistaa pelaajan roskakori-painikkeella. Pelaajan poistaminen säilyttää
                      otteluihin mahdollisesti merkityn vuorovastuun.
                    </Typography>
                  )}

                  {playersLoading ? (
                    <Stack
                      sx={{
                        alignItems: "center",
                        py: 2,
                      }}
                    >
                      <CircularProgress size={24} />
                    </Stack>
                  ) : (
                    players.length > 0 && (
                      <Stack
                        direction="row"
                        sx={{
                          flexWrap: "wrap",
                          gap: 1,
                          my: 2,
                        }}
                      >
                        {[...players]
                          .sort((a, b) => a.name.localeCompare(b.name, "fi"))
                          .map((player) => (
                            <Chip
                              key={player.id}
                              label={player.name}
                              onDelete={() => handleDeletePlayer(player.id)}
                              deleteIcon={
                                <DeleteOutlineIcon data-testid={`player-delete-${player.id}`} />
                              }
                              data-testid={`player-chip-${player.id}`}
                              title={`Poista ${player.name}`}
                            />
                          ))}
                      </Stack>
                    )
                  )}
                  <form onSubmit={handleAddPlayers}>
                    <TextField
                      multiline
                      minRows={4}
                      fullWidth
                      value={playerNames}
                      onChange={(e) => setPlayerNames(e.target.value)}
                      placeholder="Lisää pelaajia (yksi per rivi)"
                      slotProps={{ htmlInput: { "data-testid": "players-textarea" } }}
                      sx={{ mb: 2 }}
                    />
                    <Button
                      type="submit"
                      variant="contained"
                      size="small"
                      data-testid="players-add-submit"
                      disabled={addPlayersMutation.isPending}
                      startIcon={
                        addPlayersMutation.isPending ? (
                          <CircularProgress size={20} color="inherit" />
                        ) : null
                      }
                    >
                      {addPlayersMutation.isPending ? "Lisätään..." : "Lisää pelaajat"}
                    </Button>
                  </form>
                </Stack>
              )}

              {currentKey === "games" && (
                <Stack
                  sx={{
                    gap: 2,
                  }}
                >
                  <Typography component="h2" variant="h5">
                    {selectedTeam.name} joukkueen ottelut ({existingGames.length})
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{
                      color: "text.secondary",
                    }}
                  >
                    Joukkueen otteluiden hallinta. Tuo ottelut excel-tiedostota tai lisää käsin
                    painamalla "Tuo otteluita".
                  </Typography>
                  <Accordion
                    expanded={shouldExpandImport || importExpanded}
                    onChange={(_, isExpanded) => {
                      if (parsedGames.length > 0) return
                      setImportExpanded(isExpanded)
                    }}
                  >
                    <AccordionSummary
                      expandIcon={<ExpandMoreIcon />}
                      sx={{ "&:hover": { backgroundColor: "action.hover" } }}
                    >
                      <Stack
                        direction="row"
                        sx={{
                          alignItems: "center",
                          gap: 1,
                        }}
                      >
                        <UploadFileIcon />
                        <Typography component="h2" variant="h6">
                          Tuo otteluita
                        </Typography>
                      </Stack>
                    </AccordionSummary>
                    <AccordionDetails>
                      <Stack
                        sx={{
                          gap: 2,
                        }}
                      >
                        {parsedGames.length === 0 && (
                          <Box>
                            <Typography
                              variant="body2"
                              sx={{
                                color: "text.secondary",
                              }}
                            >
                              Tuo ottelut joko{" "}
                              <Link
                                href="https://elsa-myclub.hnmky.fi"
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                elsa-myclub muuntimella
                              </Link>{" "}
                              tehdyistä excel-tiedostosta tai MyClubin tapahtumalistauksesta
                              ladatusta excel-tiedostosta.
                            </Typography>
                            <Typography
                              variant="body2"
                              sx={{
                                color: "text.secondary",
                              }}
                            >
                              Voit myös lisätä otteluita yksitellen painamalla &quot;Lisää
                              manuaalisesti&quot; painiketta.
                            </Typography>
                          </Box>
                        )}
                        {parsedGames.length === 0 && (
                          <>
                            <Box
                              onDragOver={(e) => {
                                e.preventDefault()
                                setIsDragging(true)
                              }}
                              onDragLeave={() => setIsDragging(false)}
                              onDrop={handleDrop}
                              sx={{
                                border: 2,
                                borderStyle: "dashed",
                                borderColor: isDragging ? "primary.main" : "grey.300",
                                borderRadius: 2,
                                p: 3,
                                textAlign: "center",
                                bgcolor: isDragging ? "primary.50" : "transparent",
                              }}
                            >
                              <Typography
                                gutterBottom
                                sx={{
                                  color: "text.secondary",
                                }}
                              >
                                Vedä Excel-tiedosto tähän tai
                              </Typography>
                              <Button
                                variant="contained"
                                component="label"
                                startIcon={<UploadFileIcon />}
                                data-testid="excel-upload-button"
                              >
                                Valitse tiedosto
                                <input
                                  type="file"
                                  hidden
                                  accept=".xlsx,.xls"
                                  data-testid="excel-upload-input"
                                  ref={fileInputRef}
                                  onChange={(e) =>
                                    e.target.files?.[0] && handleFile(e.target.files[0])
                                  }
                                />
                              </Button>
                            </Box>
                            <Box sx={{ mt: 2 }}>
                              <Button
                                size="small"
                                startIcon={<AddIcon />}
                                onClick={handleOpenAddGame}
                                variant="outlined"
                                data-testid="manual-game-toggle"
                              >
                                Lisää manuaalisesti
                              </Button>
                            </Box>
                          </>
                        )}
                        {parsedGames.length > 0 && (
                          <>
                            <Stack
                              direction="row"
                              sx={{
                                alignItems: "center",
                                justifyContent: "space-between",
                                mb: 2,
                              }}
                            >
                              <Stack>
                                <Typography
                                  component="h3"
                                  variant="h6"
                                  data-testid="import-preview-title"
                                >
                                  Esikatselu: {parsedGames.length} ottelua
                                </Typography>
                                <Typography
                                  variant="body2"
                                  sx={{
                                    color: "text.secondary",
                                    mt: 1,
                                  }}
                                >
                                  Kotipelit on merkitty automaattisesti.
                                </Typography>
                                <Typography
                                  variant="body2"
                                  sx={{
                                    color: "text.secondary",
                                    mt: 1,
                                  }}
                                >
                                  Tarkista otteluiden oikeellisuus ja tallenna ne joukkueelle
                                  &quot;Tallenna&quot; -painikkeella sivun lopussa.
                                </Typography>
                              </Stack>
                            </Stack>

                            <GamesTable
                              games={parsedGames.map((g, i) => ({
                                key: String(i),
                                division: g.division,
                                homeTeam: g.homeTeam,
                                awayTeam: g.awayTeam,
                                date: formatDate(g.date),
                                time: g.time,
                                location: g.location,
                                isHomeGame: g.isHomeGame,
                              }))}
                              onToggleHomeGame={(key) => handleToggleHomeGame(Number(key))}
                              testIdPrefix="import-preview"
                            />

                            <Stack
                              direction="row"
                              spacing={1}
                              sx={{
                                alignItems: "center",
                                justifyContent: "flex-end",
                              }}
                            >
                              <Button
                                variant="outlined"
                                color="inherit"
                                onClick={handleCancelImport}
                                disabled={importMutation.isPending}
                                data-testid="import-cancel-bottom"
                              >
                                Peruuta
                              </Button>
                              <Button
                                variant="contained"
                                color="success"
                                onClick={() => importMutation.mutate()}
                                disabled={importMutation.isPending}
                                data-testid="import-submit"
                                sx={{ textWrap: "nowrap" }}
                              >
                                Tallenna
                              </Button>
                            </Stack>
                          </>
                        )}
                      </Stack>
                    </AccordionDetails>
                  </Accordion>

                  {/* Existing Games */}
                  {existingGames.length > 0 && (
                    <>
                      <Typography
                        variant="body2"
                        sx={{
                          color: "text.secondary",
                          mb: 2,
                        }}
                      >
                        Kotipelit mihin voi lisätä toimitsijoita tulee merkitä rivin vasemmasta
                        laidasta. Voit myös muokata tai poistaa otteluita.
                      </Typography>

                      {selectedSeason !== undefined && (
                        <Box sx={{ mb: 2 }}>
                          <SeasonSelect
                            seasons={gameSeasons}
                            value={selectedSeason}
                            onChange={setPickedSeason}
                          />
                        </Box>
                      )}

                      <GamesTable
                        games={[...seasonGames]
                          .sort((a, b) => {
                            const dateCompare = a.date.localeCompare(b.date)
                            if (dateCompare !== 0) return dateCompare
                            return a.time.localeCompare(b.time)
                          })
                          .map((g) => ({
                            key: g.id,
                            division: g.divisionId,
                            homeTeam: g.homeTeam,
                            awayTeam: g.awayTeam,
                            date: formatDate(g.date),
                            time: g.time,
                            location: g.location,
                            isHomeGame: g.isHomeGame,
                          }))}
                        onToggleHomeGame={(gameId, isHomeGame) =>
                          toggleHomeGameMutation.mutate({ gameId, isHomeGame })
                        }
                        onEdit={isAdmin ? handleOpenEditGame : undefined}
                        onDelete={handleDeleteGame}
                        testIdPrefix="existing-games"
                      />
                      <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 2 }}>
                        <Button
                          color="error"
                          size="small"
                          startIcon={<DeleteForeverIcon />}
                          onClick={handleClearAll}
                          disabled={clearGamesMutation.isPending}
                        >
                          {selectedSeason !== undefined
                            ? `Poista kaikki ottelut (${halfSeasonLabel(selectedSeason)})`
                            : "Poista kaikki ottelut"}
                        </Button>
                      </Box>
                    </>
                  )}
                </Stack>
              )}
            </>
          )
        })()}
      </Stack>
    )
  }

  return (
    <PageLayout subtitle={subtitle}>
      {user && (
        <Stack
          direction="row"
          sx={{
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 1,
            mb: 2,
          }}
        >
          {adminZoneLink || <span />}
          <CreateTeamButton />
        </Stack>
      )}
      {content}

      {/* Edit Game Dialog */}
      <Dialog
        open={editDialog.open}
        onClose={handleCloseEditDialog}
        aria-labelledby="edit-game-dialog-title"
      >
        <DialogTitle id="edit-game-dialog-title">
          {editDialog.mode === "add" ? "Lisää ottelu" : "Muokkaa ottelua"}
        </DialogTitle>
        <DialogContent>
          <Stack
            sx={{
              gap: 2,
              mt: 2,
            }}
          >
            <Stack
              direction={{ xs: "column", sm: "row" }}
              sx={{
                gap: 2,
              }}
            >
              {renderEditField(
                "Sarja",
                editDialog.division,
                (value) => setEditDialog((prev) => ({ ...prev, division: value })),
                "edit-game-division"
              )}
            </Stack>
            <Stack
              direction="row"
              sx={{
                gap: 2,
                flexWrap: "nowrap",
              }}
            >
              {renderEditField(
                "Päivämäärä",
                editDialog.date,
                (value) => setEditDialog((prev) => ({ ...prev, date: value })),
                "edit-game-date",
                { type: "date" }
              )}
              {renderEditField(
                "Aika",
                editDialog.time,
                (value) => setEditDialog((prev) => ({ ...prev, time: value })),
                "edit-game-time",
                { type: "time" }
              )}
            </Stack>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              sx={{
                gap: 2,
              }}
            >
              {renderEditField(
                "Koti",
                editDialog.homeTeam,
                (value) => setEditDialog((prev) => ({ ...prev, homeTeam: value })),
                "edit-game-home"
              )}
              {renderEditField(
                "Vieras",
                editDialog.awayTeam,
                (value) => setEditDialog((prev) => ({ ...prev, awayTeam: value })),
                "edit-game-away"
              )}
            </Stack>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              sx={{
                gap: 2,
              }}
            >
              {renderEditField(
                "Paikka",
                editDialog.location,
                (value) => setEditDialog((prev) => ({ ...prev, location: value })),
                "edit-game-location",
                { flex: 2 }
              )}
            </Stack>
            {editDialog.mode === "add" && (
              <Stack
                direction="row"
                sx={{
                  alignItems: "center",
                  gap: 1,
                }}
              >
                <Checkbox
                  checked={editDialog.isHomeGame}
                  color="success"
                  onChange={(e) =>
                    setEditDialog((prev) => ({ ...prev, isHomeGame: e.target.checked }))
                  }
                  data-testid="add-game-is-home"
                />
                <Typography variant="body2">Kotipeli (tarvitsee toimitsijat)</Typography>
              </Stack>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseEditDialog}>Peruuta</Button>
          <Button
            onClick={() =>
              editDialog.mode === "add" ? addManualGameMutation.mutate() : handleSaveEditGame()
            }
            disabled={
              !canSaveEditGame ||
              (editDialog.mode === "add"
                ? addManualGameMutation.isPending
                : updateGameDetailsMutation.isPending)
            }
            variant="contained"
            data-testid="game-dialog-submit"
          >
            {editDialog.mode === "add" ? "Lisää ottelu" : "Tallenna"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Confirmation Dialog */}
      <Dialog
        open={confirmDialog.open}
        onClose={closeConfirmDialog}
        aria-labelledby="alert-dialog-title"
        aria-describedby="alert-dialog-description"
      >
        {confirmDialog.title && (
          <DialogTitle id="alert-dialog-title">{confirmDialog.title}</DialogTitle>
        )}
        <DialogContent>
          <DialogContentText id="alert-dialog-description">
            {confirmDialog.message}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeConfirmDialog}>Peruuta</Button>
          <Button
            onClick={() => {
              confirmDialog.onConfirm()
              closeConfirmDialog()
            }}
            color="error"
            autoFocus
            data-testid="confirm-dialog-submit"
          >
            Poista
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Team Dialog - requires typing team name to confirm */}
      <Dialog
        open={deleteTeamDialog.open}
        onClose={closeDeleteTeamDialog}
        aria-labelledby="delete-team-dialog-title"
      >
        <DialogTitle id="delete-team-dialog-title">
          Poista joukkue &quot;{deleteTeamDialog.teamName}&quot;?
        </DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            Tämä poistaa myös joukkueen asetukset, ottelut sekä pelaajat. Toimintoa ei voi perua.
          </DialogContentText>
          <TextField
            fullWidth
            size="small"
            label={`Kirjoita joukkueen nimi "${deleteTeamDialog.teamName}" vahvistaaksesi`}
            value={deleteTeamDialog.confirmInput}
            onChange={(e) =>
              setDeleteTeamDialog((prev) => ({ ...prev, confirmInput: e.target.value }))
            }
            placeholder={deleteTeamDialog.teamName}
            slotProps={{ htmlInput: { "data-testid": "delete-team-confirm-input" } }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDeleteTeamDialog}>Peruuta</Button>
          <Button
            onClick={handleConfirmDeleteTeam}
            color="error"
            disabled={
              deleteTeamDialog.confirmInput !== deleteTeamDialog.teamName ||
              deleteTeamMutation.isPending
            }
            data-testid="delete-team-confirm-button"
          >
            Poista joukkue
          </Button>
        </DialogActions>
      </Dialog>

      {/* Status Snackbar - for all status information messages! */}
      <Snackbar
        open={!!snackbar}
        autoHideDuration={5000}
        onClose={() => setSnackbar(null)}
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
      >
        <Alert
          severity={snackbar?.type}
          onClose={() => setSnackbar(null)}
          sx={{ width: "100%" }}
          variant="filled"
          data-testid="status-snackbar"
        >
          {snackbar?.message}
        </Alert>
      </Snackbar>
    </PageLayout>
  )
}
