import { beforeEach, describe, expect, it } from 'vitest'
import { asUser, createDatabase, rpc } from '../dev/database.mjs'

const letters = 'abcdefghijklmnopqrstuvwxyz'
const nameOf = (i) => `Joueur ${letters[Math.floor(i / 26)]}${letters[i % 26]}x`
let db, admin, student

const call = (name, args) => rpc(db, admin, name, args)
const register = (name, group = 'G1', headers) =>
  rpc(db, null, 'register_player', { p_full_name: name, p_group: group }, headers)
async function seed(n, groupOf = (i) => `G${(i % 3) + 1}`) {
  for (let i = 0; i < n; i++) await register(nameOf(i), groupOf(i))
}
const count = async (table) => (await db.query(`select count(*)::int n from ${table}`)).rows[0].n

beforeEach(async () => {
  db = await createDatabase()
  const { rows } = await db.query(`insert into auth.users (email) values ('admin@x.ma'), ('eleve@x.ma') returning id`)
  ;[admin, student] = rows.map((r) => r.id)
  await db.query(`select private.grant_admin('ADMIN@x.ma')`)
})

describe('inscriptions', () => {
  it('enregistre et nettoie le nom', async () => {
    expect(await register('  Yassine   El Amrani ', 'G2')).toEqual({ full_name: 'Yassine El Amrani', group: 'G2' })
    expect((await rpc(db, null, 'get_tournament_info')).player_count).toBe(1)
  })

  it('refuse les doublons (casse, accents, tirets, espaces) dans un même groupe', async () => {
    await register('Élodie El-Amrani')
    for (const n of ['elodie el amrani', 'ELODIE  EL AMRANI', 'E\u0301lodie El-Amrani']) {
      await expect(register(n)).rejects.toThrow('DUPLICATE_PLAYER')
    }
    await register('Élodie El-Amrani', 'G2')
  })

  it.each([
    ['', 'G1', 'NAME_REQUIRED'],
    ['Yassine', 'G1', 'NAME_INCOMPLETE'],
    ['=CMD() Bob', 'G1', 'NAME_INVALID'],
    ['ياسين العمراني', 'G1', 'NAME_INVALID'],
    ['ab '.repeat(40), 'G1', 'NAME_TOO_LONG'],
    ['Yassine Amrani', 'G4', 'GROUP_INVALID'],
    [null, null, 'NAME_REQUIRED'],
  ])('refuse %s / %s', async (name, group, code) => {
    await expect(register(name, group)).rejects.toThrow(code)
  })

  it('bloque côté serveur quand les inscriptions sont fermées, puis rouvre', async () => {
    await call('admin_set_registrations', { p_open: false })
    await expect(register('Yassine Amrani')).rejects.toThrow('REGISTRATIONS_CLOSED')
    await call('admin_set_registrations', { p_open: true })
    await register('Yassine Amrani')
  })

  it('limite les inscriptions massives depuis une même adresse', async () => {
    const h = { 'x-forwarded-for': '1.2.3.4' }
    for (let i = 0; i < 100; i++) await register(nameOf(i), 'G1', h)
    await expect(register('Encore Quelquun', 'G1', h)).rejects.toThrow('RATE_LIMITED')
    await register('Encore Quelquun', 'G1', { 'x-forwarded-for': '5.6.7.8' })
  })
})

describe('sécurité', () => {
  const adminCalls = [
    ['admin_list_players', {}],
    ['admin_get_stats', {}],
    ['admin_list_draws', {}],
    ['admin_get_draft', {}],
    ['admin_generate_draw', { p_mode: 'random' }],
    ['admin_set_registrations', { p_open: false }],
    ['admin_update_info', { p_starts_at: null, p_location: null, p_announcement: null }],
    ...['admin_delete_player', 'admin_cancel_draft', 'admin_confirm_draw', 'admin_get_draw'].map((f) => [
      f,
      { p_id: '00000000-0000-0000-0000-000000000000' },
    ]),
    ['admin_set_published', { p_id: '00000000-0000-0000-0000-000000000000', p_published: true }],
    ['admin_update_player', { p_id: '00000000-0000-0000-0000-000000000000', p_full_name: 'A B', p_group: 'G1' }],
  ]

  it('couvre toutes les fonctions admin', async () => {
    const { rows } = await db.query(
      `select proname from pg_proc where pronamespace = 'public'::regnamespace and proname like 'admin%'`,
    )
    expect(adminCalls.map((c) => c[0]).sort()).toEqual(rows.map((r) => r.proname).sort())
  })

  it.each(adminCalls)('%s refusé aux visiteurs et aux comptes non admin', async (name, args) => {
    await expect(rpc(db, null, name, args)).rejects.toThrow('permission denied')
    await expect(rpc(db, student, name, args)).rejects.toThrow('NOT_ADMIN')
  })

  it('interdit tout accès direct aux tables', async () => {
    await seed(1)
    for (const t of ['players', 'admins', 'draws', 'teams', 'team_members', 'draw_unassigned', 'tournament_settings']) {
      await expect(asUser(db, null, (tx) => tx.query(`select * from public.${t}`))).rejects.toThrow('permission denied')
      expect((await asUser(db, student, (tx) => tx.query(`select * from public.${t}`))).rows).toEqual([])
      await expect(asUser(db, admin, (tx) => tx.query(`delete from public.${t}`))).rejects.toThrow('permission denied')
    }
    await expect(
      asUser(db, student, (tx) => tx.query(`insert into public.admins values ($1)`, [student])),
    ).rejects.toThrow('permission denied')
    await expect(
      asUser(db, student, (tx) => tx.query(`select private.grant_admin('eleve@x.ma')`)),
    ).rejects.toThrow('permission denied')
  })
})

describe('tirage', () => {
  it.each([
    [5, 1, 0],
    [10, 2, 0],
    [15, 3, 0],
    [20, 4, 0],
    [23, 4, 3],
    [32, 6, 2],
  ])('%i joueurs = %i équipes + %i restants (les deux modes)', async (n, teams, rest) => {
    await seed(n)
    for (const mode of ['random', 'balanced']) {
      const draw = await call('admin_generate_draw', { p_mode: mode })
      expect(draw.teams).toHaveLength(teams)
      expect(draw.unassigned).toHaveLength(rest)
      expect(draw.teams.every((t) => t.players.length === 5)).toBe(true)
      const names = [...draw.teams.flatMap((t) => t.players), ...draw.unassigned].map((p) => p.full_name)
      expect(new Set(names).size).toBe(n)
    }
  })

  it('refuse moins de 5 joueurs', async () => {
    await seed(4)
    await expect(call('admin_generate_draw', { p_mode: 'random' })).rejects.toThrow('NOT_ENOUGH_PLAYERS')
  })

  it('équilibre chaque groupe à un joueur près, même avec des effectifs inégaux', async () => {
    await seed(34, (i) => (i < 20 ? 'G1' : i < 29 ? 'G2' : 'G3'))
    for (let k = 0; k < 10; k++) {
      const { teams } = await call('admin_generate_draw', { p_mode: 'balanced' })
      for (const g of ['G1', 'G2', 'G3']) {
        const sizes = teams.map((t) => t.players.filter((p) => p.group === g).length)
        expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1)
      }
    }
  })

  it('mélange de façon uniforme', async () => {
    await seed(10)
    let first = 0
    const runs = 400
    for (let i = 0; i < runs; i++) {
      const d = await call('admin_generate_draw', { p_mode: 'random' })
      if (d.teams[0].players.some((p) => p.full_name === nameOf(0))) first++
    }
    expect(first / runs).toBeGreaterThan(0.35)
    expect(first / runs).toBeLessThan(0.65)
  })

  it("un brouillon confirmé est identique à l'aperçu ; un nouveau tirage garde l'historique", async () => {
    await seed(12)
    const draft = await call('admin_generate_draw', { p_mode: 'random' })
    expect(await call('admin_list_draws')).toEqual([])
    const one = await call('admin_confirm_draw', { p_id: draft.id })
    expect(one.teams).toEqual(draft.teams)
    expect(one.number).toBe(1)
    await expect(call('admin_confirm_draw', { p_id: draft.id })).rejects.toThrow('DRAFT_NOT_FOUND')
    await expect(call('admin_cancel_draft', { p_id: draft.id })).rejects.toThrow('DRAFT_NOT_FOUND')
    const two = await call('admin_generate_draw', { p_mode: 'balanced' })
    await call('admin_confirm_draw', { p_id: two.id })
    expect((await call('admin_list_draws')).map((d) => d.number)).toEqual([2, 1])
    expect((await call('admin_get_draw', { p_id: one.id })).teams).toEqual(draft.teams)
  })

  it('annuler ou relancer un brouillon ne laisse aucune trace', async () => {
    await seed(7)
    await call('admin_generate_draw', { p_mode: 'random' })
    const d = await call('admin_generate_draw', { p_mode: 'random' })
    expect(await count('draws')).toBe(1)
    await call('admin_cancel_draft', { p_id: d.id })
    for (const t of ['draws', 'teams', 'team_members', 'draw_unassigned']) expect(await count(t)).toBe(0)
  })

  it('refuse de confirmer un aperçu périmé', async () => {
    await seed(6)
    let d = await call('admin_generate_draw', { p_mode: 'random' })
    await register('Nouveau Joueur')
    await expect(call('admin_confirm_draw', { p_id: d.id })).rejects.toThrow('DRAFT_OUTDATED')
    d = await call('admin_generate_draw', { p_mode: 'random' })
    const [p] = await call('admin_list_players')
    await call('admin_delete_player', { p_id: p.id })
    await expect(call('admin_confirm_draw', { p_id: d.id })).rejects.toThrow('DRAFT_OUTDATED')
  })

  it('ne montre au public que le tirage publié, sans identifiants', async () => {
    await seed(11)
    const ids = []
    for (let i = 0; i < 2; i++) {
      const d = await call('admin_generate_draw', { p_mode: 'random' })
      await expect(call('admin_set_published', { p_id: d.id, p_published: true })).rejects.toThrow('DRAW_NOT_FOUND')
      await call('admin_confirm_draw', { p_id: d.id })
      ids.push(d.id)
    }
    expect(await rpc(db, null, 'get_published_teams')).toBeNull()
    await call('admin_set_published', { p_id: ids[0], p_published: true })
    await call('admin_set_published', { p_id: ids[1], p_published: true })
    const pub = await rpc(db, null, 'get_published_teams')
    expect(pub.teams).toHaveLength(2)
    expect(Object.keys(pub.teams[0].players[0]).sort()).toEqual(['full_name', 'group'])
    expect((await call('admin_list_draws')).map((d) => d.status)).toEqual(['published', 'confirmed'])
    await call('admin_set_published', { p_id: ids[1], p_published: false })
    expect(await rpc(db, null, 'get_published_teams')).toBeNull()
  })

  it("conserve l'historique après suppression et y reporte les corrections", async () => {
    await seed(5)
    const d = await call('admin_generate_draw', { p_mode: 'random' })
    await call('admin_confirm_draw', { p_id: d.id })
    const [a, b] = await call('admin_list_players')
    await call('admin_delete_player', { p_id: a.id })
    await call('admin_update_player', { p_id: b.id, p_full_name: 'Nom Corrigé', p_group: 'G3' })
    const names = (await call('admin_get_draw', { p_id: d.id })).teams[0].players.map((p) => p.full_name)
    expect(names).toHaveLength(5)
    expect(names).toContain(a.full_name)
    expect(names).toContain('Nom Corrigé')
  })

  it('calcule les statistiques réelles', async () => {
    await seed(7)
    let s = await call('admin_get_stats')
    expect(s).toMatchObject({ total: 7, g1: 3, g2: 2, g3: 2, teams: 0, unassigned: 7 })
    expect(s.daily).toHaveLength(14)
    expect(s.daily.at(-1).count).toBe(7)
    const d = await call('admin_generate_draw', { p_mode: 'random' })
    await call('admin_confirm_draw', { p_id: d.id })
    await register('Tardif Nouveau')
    s = await call('admin_get_stats')
    expect(s).toMatchObject({ total: 8, teams: 1, unassigned: 3, draw_number: 1 })
  })
})
