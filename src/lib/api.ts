import { createClient } from '@supabase/supabase-js'
import type { Draw, DrawMode, DrawSummary, Group, Player, PublishedTeams, Stats, TournamentInfo } from './types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

export const isConfigured = Boolean(url && key)
export const supabase = createClient(
  new URL(url || 'https://missing.invalid', window.location.origin).href,
  key || 'missing',
)

const MESSAGES: Record<string, string> = {
  NAME_REQUIRED: 'Indiquez votre nom complet.',
  NAME_INCOMPLETE: 'Indiquez le prénom et le nom.',
  NAME_INVALID: 'Le nom ne peut contenir que des lettres latines, espaces, tirets et apostrophes.',
  NAME_TOO_LONG: 'Le nom est trop long (80 caractères maximum).',
  GROUP_INVALID: 'Choisissez un groupe : G1, G2 ou G3.',
  DUPLICATE_PLAYER: 'Un joueur avec ce nom est déjà inscrit dans ce groupe.',
  REGISTRATIONS_CLOSED: 'Les inscriptions au tournoi sont actuellement fermées.',
  RATE_LIMITED: 'Trop d’inscriptions depuis ce réseau. Réessayez dans 10 minutes.',
  NOT_ADMIN: 'Accès réservé à l’administrateur. Reconnectez-vous.',
  PLAYER_NOT_FOUND: 'Ce joueur n’existe plus. Actualisez la liste.',
  NOT_ENOUGH_PLAYERS: 'Il faut au moins 5 joueurs inscrits pour lancer un tirage.',
  DRAFT_NOT_FOUND: 'Ce tirage n’est plus en attente. Actualisez la page.',
  DRAFT_OUTDATED: 'La liste des joueurs a changé depuis ce tirage. Relancez le tirage pour inclure tout le monde.',
  DRAW_NOT_FOUND: 'Ce tirage est introuvable.',
}

export class ApiError extends Error {
  code: string
  constructor(code: string) {
    super(
      MESSAGES[code] ??
        (/fetch|network|load failed/i.test(code)
          ? 'Connexion impossible. Vérifiez votre connexion internet et réessayez.'
          : 'Une erreur est survenue. Réessayez dans un instant.'),
    )
    this.code = code
  }
}

export const errorMessage = (e: unknown) => (e instanceof ApiError ? e : new ApiError(String(e))).message

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) {
    if (!MESSAGES[error.message]) console.error(fn, error)
    throw new ApiError(error.message)
  }
  return data as T
}

export const api = {
  info: () => call<TournamentInfo>('get_tournament_info'),
  register: (name: string, group: string) =>
    call<{ full_name: string; group: Group }>('register_player', { p_full_name: name, p_group: group }),
  publishedTeams: () => call<PublishedTeams | null>('get_published_teams'),

  isAdmin: () => call<boolean>('is_admin'),
  stats: () => call<Stats>('admin_get_stats'),
  players: () => call<Player[]>('admin_list_players'),
  updatePlayer: (id: string, name: string, group: Group) =>
    call<void>('admin_update_player', { p_id: id, p_full_name: name, p_group: group }),
  deletePlayer: (id: string) => call<void>('admin_delete_player', { p_id: id }),
  setRegistrations: (open: boolean) => call<void>('admin_set_registrations', { p_open: open }),
  updateInfo: (startsAt: string | null, location: string, announcement: string) =>
    call<void>('admin_update_info', { p_starts_at: startsAt, p_location: location, p_announcement: announcement }),

  generateDraw: (mode: DrawMode) => call<Draw>('admin_generate_draw', { p_mode: mode }),
  draft: () => call<Draw | null>('admin_get_draft'),
  cancelDraft: (id: string) => call<void>('admin_cancel_draft', { p_id: id }),
  confirmDraw: (id: string) => call<Draw>('admin_confirm_draw', { p_id: id }),
  setPublished: (id: string, published: boolean) =>
    call<void>('admin_set_published', { p_id: id, p_published: published }),
  draws: () => call<DrawSummary[]>('admin_list_draws'),
  draw: (id: string) => call<Draw | null>('admin_get_draw', { p_id: id }),
}
