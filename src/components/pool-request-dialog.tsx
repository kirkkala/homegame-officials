"use client"

import { Download as DownloadIcon, Share as ShareIcon } from "@mui/icons-material"
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  FormGroup,
  Stack,
  Typography,
} from "@mui/material"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { getOpenPoolRoles, getRoles, ROLE_LABELS, type Role } from "@/lib/pool-request"
import type { Game } from "@/lib/storage"
import { slugify } from "@/lib/utils"
import { DialogCloseButton } from "./dialog-close-button"

async function fetchPoolImage(url: string): Promise<Blob> {
  const res = await fetch(url)
  if (!res.ok) throw new Error("Kuvan luonti epäonnistui")
  return res.blob()
}

/**
 * Fixed top edge, roughly where a centred dialog would open: stacked dialogs line up
 * and only grow downwards.
 */
export const topAlignedDialogSx = {
  "& .MuiDialog-container": { alignItems: "flex-start" },
  "& .MuiDialog-paper": { mt: "15vh", maxHeight: "calc(100% - 15vh - 32px)" },
}

export function PoolRequestDialog({
  onClose,
  game,
  showShotClock,
  initialRole,
}: {
  onClose: () => void
  game: Game
  showShotClock: boolean
  /** Shift the dialog was opened from, selected even if not yet saved as a pool shift. */
  initialRole?: Role
}) {
  const [shareError, setShareError] = useState<string | null>(null)
  const allRoles = getRoles(showShotClock)
  // Default to the free pool shifts; the manager can pick any shifts.
  const [roles, setRoles] = useState<Role[]>(() => {
    const open = getOpenPoolRoles(game.officials, showShotClock)
    return allRoles.filter((r) => r === initialRole || open.includes(r))
  })
  const toggleRole = (role: Role) =>
    setRoles((current) =>
      allRoles.filter((r) => (r === role ? !current.includes(r) : current.includes(r)))
    )

  // Roles in the URL also bust the CDN cache when the selection changes.
  const imageUrl = `/api/games/${game.id}/pool-image?r=${roles.join(",")}`
  const {
    data: blob,
    isFetching,
    isError,
  } = useQuery({
    queryKey: ["pool-image", imageUrl],
    queryFn: () => fetchPoolImage(imageUrl),
    // Keep the old image while the new one loads, so the preview doesn't collapse.
    placeholderData: keepPreviousData,
  })

  const [objectUrl, setObjectUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!blob) {
      setObjectUrl(null)
      return
    }
    const url = URL.createObjectURL(blob)
    setObjectUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [blob])

  const fileName = `toimitsijavuoro-${game.date.slice(0, 10)}-${slugify(game.awayTeam)}.png`
  const file = blob ? new File([blob], fileName, { type: "image/png" }) : null
  // Web Share with files: phones (iOS/Android) offer WhatsApp here; hidden where unsupported.
  const canShare = !!file && !!navigator.canShare?.({ files: [file] })
  // While a new image loads the old one is still shown; don't let it be shared by mistake.
  const ready = !!objectUrl && !isFetching && !isError

  const handleShare = async () => {
    if (!file) return
    setShareError(null)
    try {
      await navigator.share({ files: [file] })
    } catch (error) {
      // User cancelling the share sheet is not an error.
      if (error instanceof DOMException && error.name === "AbortError") return
      setShareError("Jakaminen epäonnistui, yritä uudelleen.")
    }
  }

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth sx={topAlignedDialogSx}>
      <DialogTitle sx={{ pb: 1 }}>
        <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between" }}>
          <Typography variant="h6" component="span">
            Kysy tekijää poolista
          </Typography>
          <DialogCloseButton onClick={onClose} />
        </Stack>
      </DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
          Valitse mihin vuoroon tekijä tai tekijät tarvitaan ja jaa generoitu kuva viestinä
          WhatsAppin toimitsijapooliin.
        </Typography>
        <FormGroup row sx={{ mb: 2 }}>
          {allRoles.map((role) => (
            <FormControlLabel
              key={role}
              control={
                <Checkbox
                  size="small"
                  checked={roles.includes(role)}
                  onChange={() => toggleRole(role)}
                />
              }
              // Short label: "Pöytäkirja (eSCO)" → "Pöytäkirja"
              label={ROLE_LABELS[role].split(" (")[0]}
            />
          ))}
        </FormGroup>
        <Box
          sx={{
            position: "relative",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            minHeight: 200,
            bgcolor: "grey.100",
            borderRadius: 1,
            p: 2,
          }}
        >
          {isError && !isFetching && <Alert severity="error">Kuvan luonti epäonnistui</Alert>}
          {objectUrl && !isError && (
            // biome-ignore lint/performance/noImgElement: blob URL preview, long-press saves on mobile
            <img
              src={objectUrl}
              alt="Toimitsijavuoron kuva"
              data-testid="pool-image-preview"
              style={{
                width: "100%",
                height: "auto",
                display: "block",
                border: "1px solid rgba(0, 0, 0, 0.12)",
                borderRadius: 4,
                boxShadow: "0 2px 8px rgba(0, 0, 0, 0.15)",
                opacity: isFetching ? 0.3 : 1,
                transition: "opacity 0.2s",
              }}
            />
          )}
          {isFetching && (
            <Stack
              sx={{
                position: "absolute",
                inset: 0,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <CircularProgress size={28} aria-label="Kuvaa luodaan" />
            </Stack>
          )}
        </Box>
        {shareError && (
          <Alert severity="warning" sx={{ mt: 2 }}>
            {shareError}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        {/* Phones get the native sheet (save to photos, WhatsApp); a download elsewhere. */}
        {canShare ? (
          <Button
            variant="contained"
            onClick={handleShare}
            disabled={!ready}
            startIcon={<ShareIcon />}
          >
            Jaa kuva
          </Button>
        ) : (
          <Button
            variant="contained"
            component="a"
            href={ready ? (objectUrl ?? undefined) : undefined}
            download={fileName}
            disabled={!ready}
            startIcon={<DownloadIcon />}
          >
            Tallenna
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}
