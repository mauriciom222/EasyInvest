import express from 'express'
import session from 'express-session'
import { rateLimit } from 'express-rate-limit'
import bcrypt from 'bcryptjs'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
const ticker = /^[A-Z0-9][A-Z0-9.-]{1,19}$/
const valid = (s, n = 150) => typeof s === 'string' && s.trim().length && s.length <= n
const positive = (n) => Number.isInteger(n) && n > 0 && n <= 2147483647
const emptyHash = bcrypt.hashSync(randomBytes(24).toString('hex'), 12)

// Compatibilidade de leitura com os registros antigos. Nunca envia o campo password ao navegador.
async function verify(password, stored) {
  if (typeof stored !== 'string' || !stored) {
    await bcrypt.compare(password, emptyHash)
    return false
  }
  if (stored.startsWith('$2'))
    return Buffer.byteLength(password) <= 72 && bcrypt.compare(password, stored)
  await bcrypt.compare(password, emptyHash)
  const a = Buffer.from(password),
    b = Buffer.from(stored)
  return a.length === b.length && timingSafeEqual(a, b)
}

export function makeApp(db, backend, request = fetch) {
  const app = express()
  app.disable('x-powered-by')
  app.use((req, res, next) => {
    res.set({
      'Cache-Control': 'no-store',
      'X-Frame-Options': 'DENY',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    })
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '')) return res.sendStatus(403)
    if (
      !['GET', 'HEAD'].includes(req.method) &&
      (!req.is('application/json') || req.get('Origin') !== 'http://' + req.headers.host)
    )
      return res.sendStatus(403)
    next()
  })
  app.get('/', (_, res) =>
    res.sendFile(fileURLToPath(new URL('../frontend/dist/index.html', import.meta.url))),
  )
  app.use(express.json({ limit: '8kb' }))
  app.use(
    session({
      name: 'ei.sid',
      secret: randomBytes(48).toString('hex'),
      saveUninitialized: false,
      resave: false,
      cookie: { sameSite: 'strict', httpOnly: true, maxAge: 3600000 },
    }),
  )
  const limit = rateLimit({ windowMs: 60000, limit: 12, standardHeaders: true, legacyHeaders: false })
  const query = async (sql, ...params) => (await db.execute(sql, params))[0]
  const call = (path, body) =>
    request(backend + '/v1' + path, {
      method: body ? 'POST' : 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(55000),
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    })
  let creating = false
  app.post('/auth/register', limit, async (req, res) => {
    const { username, email, password } = req.body
    if (
      !valid(username, 80) ||
      username.includes('@') ||
      !valid(email, 180) ||
      !/^\S+@[^@\s]+\.[^@\s]+$/.test(email) ||
      !valid(password) ||
      password.length < 10 ||
      Buffer.byteLength(password) > 72
    )
      return res.sendStatus(400)
    if (creating) return res.sendStatus(409)
    creating = true
    try {
      const found = await query(
        'SELECT 1 FROM tb_users WHERE username IN (?,?) OR email IN (?,?) LIMIT 1',
        username.trim(),
        email.trim(),
        username.trim(),
        email.trim(),
      )
      if (found.length) return res.sendStatus(409)
      const reply = await call('/users', {
        username: username.trim(),
        email: email.trim().toLowerCase(),
        password: await bcrypt.hash(password, 12),
      })
      res.sendStatus(reply.ok ? 201 : 502)
    } finally {
      creating = false
    }
  })
  app.post('/auth/login', limit, async (req, res) => {
    const { login, password } = req.body
    if (!valid(login, 255) || !valid(password, 255)) return res.sendStatus(400)
    const rows = await query(
      'SELECT BIN_TO_UUID(user_id) AS userId, username,email,password FROM tb_users WHERE email=? OR username=? LIMIT 2',
      login.trim(),
      login.trim(),
    )
    const row = rows.length === 1 ? rows[0] : null
    if (!(await verify(password, row?.password))) return res.sendStatus(401)
    await new Promise((ok, fail) => req.session.regenerate((err) => (err ? fail(err) : ok())))
    req.session.user = { userId: row.userId, username: row.username, email: row.email }
    res.json(req.session.user)
  })
  app.post('/auth/logout', (req, res) =>
    req.session.destroy((err) =>
      err ? res.sendStatus(500) : res.clearCookie('ei.sid').sendStatus(204),
    ),
  )
  app.use((req, res, next) => (req.session.user ? next() : res.sendStatus(401)))
  app.get('/auth/me', (req, res) => res.json(req.session.user))
  app.get('/v1/users', (req, res) => res.json([req.session.user]))
  app.get('/v1/users/:id', (req, res) =>
    req.params.id === req.session.user.userId ? res.json(req.session.user) : res.sendStatus(403),
  )
  async function forward(res, path, body) {
    const reply = await call(path, body)
    if (!reply.ok) return res.sendStatus(reply.status >= 400 ? reply.status : 502)
    if (body) return res.sendStatus(204)
    const rows = await reply.json()
    if (!Array.isArray(rows)) return res.sendStatus(502)
    res.json(rows)
  }
  app.all('/v1/users/:id/accounts', async (req, res) => {
    const id = req.session.user.userId
    if (req.params.id !== id || !uuid.test(id)) return res.sendStatus(403)
    const path = '/users/' + id + '/accounts'
    if (req.method === 'GET') return forward(res, path)
    if (req.method !== 'POST') return res.sendStatus(405)
    const { description, street, number } = req.body
    if (!valid(description) || !valid(street, 180) || !positive(number)) return res.sendStatus(400)
    return forward(res, path, { description, street, number })
  })
  app.post('/v1/stocks', async (req, res) => {
    const { stockId, description } = req.body
    if (typeof stockId !== 'string' || !ticker.test(stockId) || !valid(description, 160))
      return res.sendStatus(400)
    if ((await query('SELECT 1 FROM tb_stocks WHERE stock_id=?', stockId)).length)
      return res.sendStatus(409)
    return forward(res, '/stocks', { stockId, description })
  })
  app.all('/v1/accounts/:id/stocks', async (req, res) => {
    const id = req.params.id
    if (
      !uuid.test(id) ||
      !(
        await query(
          'SELECT 1 FROM tb_accounts WHERE account_id=UUID_TO_BIN(?) AND user_id=UUID_TO_BIN(?)',
          id,
          req.session.user.userId,
        )
      ).length
    )
      return res.sendStatus(403)
    const path = '/accounts/' + id + '/stocks'
    if (req.method === 'GET') return forward(res, path)
    if (req.method !== 'POST') return res.sendStatus(405)
    const { stockid, quantity } = req.body
    if (typeof stockid !== 'string' || !ticker.test(stockid) || !positive(quantity))
      return res.sendStatus(400)
    return forward(res, path, { stockid, quantity })
  })
  app.use((req, res) => res.sendStatus(404))
  app.use((err, req, res, next) => {
    res.sendStatus(err.status === 400 ? 400 : 503)
  })
  return app
}
