"use client"

import { Download as DownloadIcon, Share as ShareIcon } from "@mui/icons-material"
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from "@mui/material"
import { useQuery } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import type { Role } from "@/lib/pool-request"
import type { Game } from "@/lib/storage"
import { slugify } from "@/lib/utils"
import { DialogCloseButton } from "./dialog-close-button"

async function fetchPoolImage(url: string): Promise<Blob> {
  const res = await fetch(url)
  if (!res.ok) throw new Error("Kuvan luonti epäonnistui")
  return res.blob()
}

export function PoolRequestDialog({
  open,
  onClose,
  game,
  openRoles,
}: {
  open: boolean
  onClose: () => void
  game: Game
  openRoles: Role[]
}) {
  const [shareError, setShareError] = useState<string | null>(null)

  // Open roles in the URL bust the CDN cache when shifts change.
  const imageUrl = `/api/games/${game.id}/pool-image?r=${openRoles.join(",")}`
  const {
    data: blob,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["pool-image", imageUrl],
    queryFn: () => fetchPoolImage(imageUrl),
    enabled: open,
  })

  const [objectUrl, setObjectUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    setObjectUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [blob])

  const fileName = `toimitsijavuoro-${game.date.slice(0, 10)}-${slugify(game.awayTeam)}.png`
  const file = blob ? new File([blob], fileName, { type: "image/png" }) : null
  // Web Share with files: phones (iOS/Android) offer WhatsApp here; hidden where unsupported.
  const canShare = !!file && !!navigator.canShare?.({ files: [file] })

  const handleShare = async () => {
    if (!file) return
    setShareError(null)
    try {
      await navigator.share({ files: [file] })
    } catch (error) {
      // User cancelling the share sheet is not an error.
      if (error instanceof DOMException && error.name === "AbortError") return
      setShareError("Jakaminen epäonnistui, tallenna kuva ja jaa se erikseen.")
    }
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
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
          Tallenna kuva tai jaa suoraan Whatsapp toimitsijapooliissa "Jaa" painikkeella.
        </Typography>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            minHeight: 200,
            bgcolor: "grey.100",
            borderRadius: 1,
            overflow: "hidden",
          }}
        >
          {isLoading && <CircularProgress size={28} />}
          {isError && <Alert severity="error">Kuvan luonti epäonnistui</Alert>}
          {objectUrl && !isLoading && !isError && (
            // biome-ignore lint/performance/noImgElement: blob URL preview, long-press saves on mobile
            <img
              src={objectUrl}
              alt="Toimitsijavuoron kuva"
              data-testid="pool-image-preview"
              style={{ width: "100%", height: "auto", display: "block" }}
            />
          )}
        </Box>
        {shareError && (
          <Alert severity="warning" sx={{ mt: 2 }}>
            {shareError}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Stack direction="row" sx={{ gap: 1, flexWrap: "wrap", justifyContent: "flex-end" }}>
          <Button
            component="a"
            href={objectUrl ?? undefined}
            download={fileName}
            disabled={!objectUrl}
            startIcon={<DownloadIcon />}
          >
            Tallenna
          </Button>
          {canShare && (
            <Button variant="contained" onClick={handleShare} startIcon={<ShareIcon />}>
              Jaa
            </Button>
          )}
        </Stack>
      </DialogActions>
    </Dialog>
  )
}
