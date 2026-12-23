// Minimal stand-in for Supabase's REST and Auth endpoints, backed by a real Postgres
// (PGlite) running the project's migrations. Local development only.
import { createServer } from 'node:http'
import { mkdirSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { createDatabase, rpc } from './database.mjs'

const email = process.env.LOCAL_ADMIN_EMAIL ?? 'admin@local.test'
const password = process.env.LOCAL_ADMIN_PASSWORD ?? randomBytes(6).toString('hex')
const dir = process.env.LOCAL_DB_DIR ?? '.data/postgres'
mkdirSync(dir, { recursive: true })

const db = await createDatabase(dir)
const { rows } = await db.query(
  `insert into auth.users (email) values ($1) on conflict (email) do update set email = excluded.email returning id`,
  [email],
)
const user = { id: rows[0].id, email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} }
await db.query('select private.grant_admin($1)', [email])

const sessions = new Set()
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')

createServer(async (req, res) => {
  const send = (status, body) => {
    res.writeHead(status, { 'content-type': 'application/json' })
    res.end(body === undefined ? undefined : JSON.stringify(body))
  }
  try {
    let raw = ''
    for await (const chunk of req) raw += chunk
    const body = raw ? JSON.parse(raw) : {}
    const { pathname } = new URL(req.url, 'http://local')
    const token = (req.headers.authorization ?? '').replace('Bearer ', '')
    const userId = sessions.has(token) ? user.id : null

    if (pathname === '/auth/v1/token') {
      const ok = body.refresh_token ? sessions.has(body.refresh_token) : body.email === email && body.password === password
      if (!ok) return send(400, { code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials' })
      const exp = Math.floor(Date.now() / 1000) + 3600
      const access = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, exp, role: 'authenticated' })}.${randomBytes(24).toString('base64url')}`
      sessions.add(access)
      return send(200, { access_token: access, refresh_token: access, token_type: 'bearer', expires_in: 3600, expires_at: exp, user })
    }
    if (pathname === '/auth/v1/user') return userId ? send(200, user) : send(401, { msg: 'Unauthorized' })
    if (pathname === '/auth/v1/logout') return sessions.delete(token), send(204)
    if (pathname.startsWith('/rest/v1/rpc/')) {
      return send(200, (await rpc(db, userId, pathname.slice(13), body)) ?? null)
    }
    send(404, { message: 'Not found' })
  } catch (e) {
    send(e.code === '42501' ? 403 : 400, { code: e.code, message: e.message })
  }
}).listen(54321, '127.0.0.1', () => console.log(`Local backend ready — admin: ${email} / ${password}`))
