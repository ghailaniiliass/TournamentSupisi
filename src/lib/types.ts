export const GROUPS = ['G1', 'G2', 'G3'] as const
export type Group = (typeof GROUPS)[number]
export const GROUP_YEAR: Record<Group, string> = { G1: '1ère année', G2: '2ème année', G3: '3ème année' }

export type TournamentInfo = {
  registrations_open: boolean
  starts_at: string | null
  location: string | null
  announcement: string | null
  player_count: number
  draw_published: boolean
}
export type Player = { id: string; full_name: string; group: Group; created_at: string }
export type TeamPlayer = { full_name: string; group: Group }
export type Team = { number: number; name: string; players: TeamPlayer[] }
export type PublishedTeams = { published_at: string; teams: Team[] }
export type DrawMode = 'random' | 'balanced'
export type DrawStatus = 'draft' | 'confirmed' | 'published'
export type Draw = {
  id: string
  number: number | null
  mode: DrawMode
  status: DrawStatus
  total_players: number
  created_at: string
  confirmed_at: string | null
  published_at: string | null
  teams: Team[]
  unassigned: TeamPlayer[]
}
export type DrawSummary = Pick<Draw, 'id' | 'mode' | 'status' | 'total_players' | 'published_at'> & {
  number: number
  confirmed_at: string
  team_count: number
  unassigned_count: number
}
export type Stats = {
  total: number
  g1: number
  g2: number
  g3: number
  teams: number
  unassigned: number
  draw_number: number | null
  draw_status: DrawStatus | null
  registrations_open: boolean
  daily: { day: string; count: number }[]
}
export const MODE_LABEL: Record<DrawMode, string> = { random: 'Totalement aléatoire', balanced: 'Groupes équilibrés' }
