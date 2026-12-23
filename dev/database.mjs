// In-process Postgres (PGlite) with the Supabase roles, running the real migrations.
// Used by the tests and by `npm run dev:local`. Never part of the production build.
import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

const migrations = new URL('../supabase/migrations/', import.meta.url)

export async function createDatabase(dataDir) {
  const db = await PGlite.create(dataDir)
  const { rows } = await db.query(`select to_regclass('public.players') is not null as ready`)
  if (!rows[0].ready) {
    await db.exec(`
      create role anon; create role authenticated;
      grant usage on schema public to anon, authenticated;
      alter default privileges in schema public grant all on tables to anon, authenticated;
      alter default privileges in schema public grant execute on functions to anon, authenticated;
      create schema auth; grant usage on schema auth to anon, authenticated;
      create table auth.users (id uuid primary key default gen_random_uuid(), email text unique);
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;`)
    for (const file of readdirSync(migrations).sort()) {
      if (file.endsWith('.sql')) await db.exec(readFileSync(new URL(file, migrations), 'utf8'))
    }
  }
  return db
}

/** Runs `fn(tx)` as an API caller would: anon, or authenticated with a user id. */
export function asUser(db, userId, fn, headers = {}) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.headers', $2, true)`, [
      userId ?? '',
      JSON.stringify(headers),
    ])
    await tx.exec(`set local role ${userId ? 'authenticated' : 'anon'}`)
    return fn(tx)
  })
}

/** Calls a function by named arguments, like PostgREST's /rpc endpoint. */
export async function rpc(db, userId, name, args = {}, headers) {
  if (!/^[a-z_]+$/.test(name) || !Object.keys(args).every((k) => /^[a-z_]+$/.test(k))) throw new Error('Bad call')
  const keys = Object.keys(args)
  const sql = `select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as result`
  return asUser(db, userId, async (tx) => (await tx.query(sql, Object.values(args))).rows[0].result, headers)
}
