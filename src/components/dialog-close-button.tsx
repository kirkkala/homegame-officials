"use client"

import { Close as CloseIcon } from "@mui/icons-material"
import { IconButton } from "@mui/material"

/** Small "×" close button for dialog headers, shared so every dialog looks the same. */
export function DialogCloseButton({
  onClick,
  label = "Sulje",
}: {
  onClick: () => void
  label?: string
}) {
  return (
    <IconButton size="small" aria-label={label} onClick={onClick}>
      <CloseIcon sx={{ fontSize: "1rem" }} />
    </IconButton>
  )
}
