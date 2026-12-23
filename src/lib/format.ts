export const formatDate = (iso: string) =>
  new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))
export const formatLongDate = (iso: string) =>
  new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso))
export const formatTime = (iso: string) =>
  new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
export const plural = (n: number, one: string, many = one + 's') => `${n} ${n < 2 ? one : many}`
/** Accent- and case-insensitive search key. */
export const searchKey = (s: string) =>
  s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\s'.-]+/g, ' ').trim()

/** Distinct accent per team: the golden angle keeps neighbouring teams far apart in hue. */
export const teamHue = (n: number) => Math.round((76 + (n - 1) * 137.508) % 360)
export const teamColor = (n: number) => `hsl(${teamHue(n)} 88% 62%)`
