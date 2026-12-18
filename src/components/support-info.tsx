"use client"

import {
  ExpandLess as ExpandLessIcon,
  ExpandMore as ExpandMoreIcon,
  SupportAgent as SupportAgentIcon,
  WhatsApp as WhatsAppIcon,
} from "@mui/icons-material"
import { Box, Button, Collapse, Typography } from "@mui/material"
import { useSession } from "next-auth/react"
import { useState } from "react"

const SUPPORT_GROUP_URL = "https://chat.whatsapp.com/DfC9XkpUxxjI86SBwVOqmr?mode=gi_t"

// Same width and side padding as the header toolbar, so the tab hangs from its left edge
const containerSx = { maxWidth: 1105, mx: "auto", width: "100%", px: { xs: 2, sm: 3 } }

/**
 * "Tuki" tab hanging from the bottom of the header. Clicking it pulls the support
 * channels down from under the header. Logged in users only.
 */
export function SupportButton() {
  const { data: session } = useSession()
  const [open, setOpen] = useState(false)
  if (!session) return null

  return (
    <Box>
      <Collapse in={open} unmountOnExit>
        <Box sx={{ bgcolor: "info.main", color: "info.contrastText" }}>
          <Box sx={{ ...containerSx, py: 2 }}>
            <Typography>
              Tarvitsetko apua sovelluksen käytössä tai onko sinulla kehitysidea? Kirjoita HNMKY
              jojojen WhatsApp ryhmään tai liity &quot;
              <em>HNMKY nettiappit (elsa/myclub/toimitsijat)</em>&quot; ryhmään.
            </Typography>
            <Button
              href={SUPPORT_GROUP_URL}
              target="_blank"
              rel="noopener noreferrer"
              variant="outlined"
              color="inherit"
              size="small"
              startIcon={<WhatsAppIcon />}
              sx={{ mt: 2, mb: 1 }}
            >
              Liity Nettiapit-WhatsApp ryhmään
            </Button>
          </Box>
        </Box>
      </Collapse>
      <Box sx={containerSx}>
        <Button
          variant="contained"
          color="info"
          size="small"
          disableElevation
          startIcon={<SupportAgentIcon />}
          endIcon={open ? <ExpandLessIcon /> : <ExpandMoreIcon />}
          onClick={() => setOpen((isOpen) => !isOpen)}
          aria-expanded={open}
          data-testid="support-button"
          sx={{ textTransform: "none", borderRadius: "0 0 8px 8px" }}
        >
          Tuki
        </Button>
      </Box>
    </Box>
  )
}
