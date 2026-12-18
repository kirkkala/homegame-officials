"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useSession } from "next-auth/react"
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react"
import {
  createTeam as apiCreateTeam,
  deleteTeam as apiDeleteTeam,
  getManagedTeams,
  getSelectedTeamId,
  getTeams,
  setSelectedTeamId,
  type Team,
} from "@/lib/storage"
import { findTeamBySlugOrId } from "@/lib/team-naming"

type TeamContextType = {
  teams: Team[]
  selectedTeam: Team | null
  isLoading: boolean
  selectTeam: (teamId: string | null) => void
  createTeam: (name: string) => Promise<Team>
  deleteTeam: (id: string) => Promise<void>
  refreshTeams: () => Promise<Team[]>
}

const TeamContext = createContext<TeamContextType | null>(null)

export function TeamProvider({ children }: { children: ReactNode }) {
  const [teams, setTeams] = useState<Team[]>([])
  const [selectedTeamId, setSelectedTeamIdState] = useState<string | null>(null)
  // This tab's selection, readable from the init effect without re-running it
  const selectedTeamIdRef = useRef<string | null>(null)
  const setSelected = useCallback((teamId: string | null) => {
    selectedTeamIdRef.current = teamId
    setSelectedTeamIdState(teamId)
  }, [])
  const [isLoading, setIsLoading] = useState(true)
  const { data: session, status } = useSession()
  const user = session?.user
  const authLoading = status === "loading"

  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const isHallinta = pathname.startsWith("/hallinta")

  const refreshTeams = useCallback(async () => {
    try {
      if (isHallinta) {
        if (!user) {
          setTeams([])
          return []
        }
        const loadedTeams = await getManagedTeams()
        setTeams(loadedTeams)
        return loadedTeams
      }
      const loadedTeams = await getTeams()
      setTeams(loadedTeams)
      return loadedTeams
    } catch {
      setTeams([])
      return []
    }
  }, [isHallinta, user])

  // The URL carries the slug (or the id until a team has one)
  const updateUrl = useCallback(
    (teamSlug: string | null) => {
      const params = new URLSearchParams(searchParams.toString())
      if (teamSlug) {
        params.set("team", teamSlug)
        router.replace(`${pathname}?${params.toString()}`, { scroll: false })
      } else {
        params.delete("team")
        router.replace(params.size ? `${pathname}?${params.toString()}` : pathname, {
          scroll: false,
        })
      }
    },
    [searchParams, router, pathname]
  )

  useEffect(() => {
    // This runs again on every URL change and session refresh; a run that has been
    // superseded must not apply its outdated result
    let cancelled = false
    const init = async () => {
      if (authLoading) return
      if (isHallinta && !user) {
        setTeams([])
        setSelected(null)
        setSelectedTeamId(null)
        setIsLoading(false)
        return
      }
      const loadedTeams = await refreshTeams()
      if (cancelled) return
      const urlTeam = searchParams.get("team")

      // Priority: URL > this tab's selection > localStorage (validate team exists).
      // The URL value is a slug, or an id from an old shared link — both resolve,
      // and an old link is rewritten to the current slug.
      // localStorage is shared by all tabs, so it only picks the team for a fresh visit:
      // a link without ?team= must not switch this tab to a team open in another tab.
      const findTeam = (key: string | null) => findTeamBySlugOrId(loadedTeams, key)
      const team =
        findTeam(urlTeam) ??
        findTeam(selectedTeamIdRef.current) ??
        findTeam(getSelectedTeamId()) ??
        null

      if (team) {
        // Stored only when the selection changes, so a re-run in a background tab
        // does not overwrite what another tab has stored
        if (team.id !== selectedTeamIdRef.current) setSelectedTeamId(team.id)
        setSelected(team.id)
        const slug = team.slug ?? team.id
        if (urlTeam !== slug) updateUrl(slug)
      } else {
        setSelected(null)
        setSelectedTeamId(null)
      }

      setIsLoading(false)
    }
    init()
    return () => {
      cancelled = true
    }
  }, [authLoading, isHallinta, refreshTeams, searchParams, setSelected, updateUrl, user])

  const applySelection = useCallback(
    (team: Team | null) => {
      setSelected(team?.id ?? null)
      setSelectedTeamId(team?.id ?? null)
      updateUrl(team ? (team.slug ?? team.id) : null)
    },
    [setSelected, updateUrl]
  )

  const selectTeam = useCallback(
    (teamId: string | null) => applySelection(teams.find((team) => team.id === teamId) ?? null),
    [teams, applySelection]
  )

  const createTeam = useCallback(
    async (name: string) => {
      const newTeam = await apiCreateTeam(name)
      setTeams((prev) => [...prev, newTeam])
      // Auto-select the new team
      applySelection(newTeam)
      return newTeam
    },
    [applySelection]
  )

  const deleteTeamHandler = useCallback(
    async (id: string) => {
      await apiDeleteTeam(id)
      setTeams((prev) => {
        const remaining = prev.filter((team) => team.id !== id)
        // If deleted team was selected, select another one
        if (selectedTeamId === id) {
          const newSelection = remaining.length > 0 ? remaining[0].id : null
          selectTeam(newSelection)
        }
        return remaining
      })
    },
    [selectedTeamId, selectTeam]
  )

  const selectedTeam = teams.find((team) => team.id === selectedTeamId) ?? null

  return (
    <TeamContext.Provider
      value={{
        teams,
        selectedTeam,
        isLoading,
        selectTeam,
        createTeam,
        deleteTeam: deleteTeamHandler,
        refreshTeams,
      }}
    >
      {children}
    </TeamContext.Provider>
  )
}

export function useTeam() {
  const context = useContext(TeamContext)
  if (!context) {
    throw new Error("useTeam must be used within a TeamProvider")
  }
  return context
}
