"use client"

import { ArrowBack as ArrowBackIcon } from "@mui/icons-material"
import {
  Box,
  Button,
  CircularProgress,
  Container,
  Divider,
  Paper,
  Stack,
  Tab,
  Tabs,
  Typography,
} from "@mui/material"
import { useQuery } from "@tanstack/react-query"
import NextLink from "next/link"
import { useSession } from "next-auth/react"
import { useState } from "react"
import { AdminStats } from "@/components/admin-stats"
import { CreateTeamButton } from "@/components/create-team-button"
import { Footer } from "@/components/footer"
import { MainHeader } from "@/components/header"
import { getUsers } from "@/lib/storage"

const PageLayout = ({ children }: { children: React.ReactNode }) => (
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

export default function AdminPage() {
  const { data: session, status } = useSession()
  const user = session?.user
  const authLoading = status === "loading"
  const isAdmin = !!user?.isAdmin
  const [tab, setTab] = useState<"stats" | "users">("stats")

  const { data: users = [], isLoading: usersLoading } = useQuery({
    queryKey: ["users"],
    queryFn: getUsers,
    enabled: isAdmin,
  })

  if (authLoading) {
    return (
      <PageLayout>
        <Stack
          sx={{
            alignItems: "center",
            py: 8,
          }}
        >
          <CircularProgress />
        </Stack>
      </PageLayout>
    )
  }

  if (!isAdmin) {
    return (
      <PageLayout>
        <Stack
          sx={{
            alignItems: "center",
            py: 8,
            gap: 2,
          }}
        >
          <Typography>Tämä sivu on vain järjestelmän pääkäyttäjälle.</Typography>
          <Button component={NextLink} href="/hallinta">
            Siirry joukkueen asetuksiin
          </Button>
        </Stack>
      </PageLayout>
    )
  }

  return (
    <PageLayout>
      <Stack
        sx={{
          gap: 3,
        }}
      >
        <Box>
          {/* Same top row as on /hallinta: link on the left, create button on the right */}
          <Stack
            direction="row"
            sx={{ alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 1 }}
          >
            <Button
              component={NextLink}
              href="/hallinta"
              size="small"
              startIcon={<ArrowBackIcon />}
              sx={{ color: "text.secondary" }}
            >
              Takaisin joukkueen asetuksiin
            </Button>
            <CreateTeamButton />
          </Stack>
          <Typography component="h2" variant="h5" sx={{ mt: 1 }}>
            Admin zone
          </Typography>
        </Box>

        <Tabs
          value={tab}
          onChange={(_, value) => setTab(value)}
          sx={{ borderBottom: 1, borderColor: "divider" }}
        >
          <Tab value="stats" label="Tilastot" />
          <Tab value="users" label="Käyttäjät" />
        </Tabs>

        {tab === "stats" && <AdminStats />}

        {tab === "users" && (
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Stack
              sx={{
                gap: 2,
              }}
            >
              <Typography component="h3" variant="h6">
                Rekisteröityneet käyttäjät ({users.length})
              </Typography>
              {usersLoading ? (
                <Stack
                  sx={{
                    alignItems: "center",
                    py: 2,
                  }}
                >
                  <CircularProgress size={24} />
                </Stack>
              ) : users.length === 0 ? (
                <Typography
                  variant="body2"
                  sx={{
                    color: "text.secondary",
                  }}
                >
                  Ei rekisteröityneitä käyttäjiä.
                </Typography>
              ) : (
                <Stack divider={<Divider />}>
                  {users.map((u) => (
                    <Box
                      key={u.id}
                      sx={{
                        py: 1.5,
                      }}
                    >
                      <Typography
                        sx={{
                          overflowWrap: "anywhere",
                        }}
                      >
                        {u.email}
                      </Typography>
                      {u.teams.length > 0 ? (
                        <Box
                          component="ul"
                          sx={{
                            m: 0,
                            mt: 0.5,
                            pl: 2.5,
                          }}
                        >
                          {u.teams.map((t) => (
                            <Typography
                              key={t.id}
                              component="li"
                              variant="body2"
                              sx={{
                                color: "text.secondary",
                              }}
                            >
                              {t.name}
                            </Typography>
                          ))}
                        </Box>
                      ) : (
                        <Typography
                          variant="body2"
                          sx={{
                            mt: 0.5,
                            color: "text.secondary",
                          }}
                        >
                          ei hallittavia joukkueita
                        </Typography>
                      )}
                    </Box>
                  ))}
                </Stack>
              )}
            </Stack>
          </Paper>
        )}
      </Stack>
    </PageLayout>
  )
}
