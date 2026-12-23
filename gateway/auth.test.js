import test from 'node:test'
import assert from 'node:assert/strict'
import { makeApp } from './app.js'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'

test('Cadastro, sessão, isolamento de carteiras, saída e compatibilidade', async (t) => {
  const id = randomUUID(),
    account = randomUUID()
  let row,
    called = 0
  const db = {
    async execute(sql, args) {
      if (sql.includes('FROM tb_accounts'))
        return [args[0] === account && args[1] === id ? [{ ok: true }] : []]
      return [row ? [row] : []]
    },
  }
  const app = makeApp(db, 'http://java:8080', async (path, init) => {
    called++
    if (path.endsWith('/users')) {
      row = { userId: id, ...JSON.parse(init.body) }
      return new Response(null, { status: 201 })
    }
    return Response.json([])
  })
  const srv = app.listen(0, '127.0.0.1')
  t.after(() => srv.close())
  await once(srv, 'listening')
  const origin = 'http://127.0.0.1:' + srv.address().port
  let cookie = ''
  async function call(path, body, source = origin) {
    const r = await fetch(origin + path, {
      method: body ? 'POST' : 'GET',
      headers: { origin: source, cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (r.headers.get('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0]
    return r
  }
  const credentials = { login: 'perfil', password: 'exemplo-local-1234' }
  assert.equal((await call('/v1/users')).status, 401)
  assert.equal((await call('/auth/login', credentials, 'http://outro')).status, 403)
  assert.equal(
    (
      await call('/auth/register', {
        username: 'perfil',
        email: 'p@example.org',
        password: credentials.password,
      })
    ).status,
    201,
  )
  assert.match(row.password, /^\$2/)
  assert.equal((await call('/auth/login', { ...credentials, password: 'errada' })).status, 401)
  assert.equal((await call('/auth/login', credentials)).status, 200)
  assert.match(cookie, /ei.sid/)
  assert.doesNotMatch(await (await call('/v1/users')).text(), /password/)
  assert.equal((await call('/v1/users/' + randomUUID() + '/accounts')).status, 403)
  assert.equal(
    (await call('/v1/accounts/' + randomUUID() + '/stocks', { stockid: 'ITUB4', quantity: 10 })).status,
    403,
  )
  assert.equal(called, 1)
  assert.equal((await call('/v1/accounts/' + account + '/stocks')).status, 200)
  const old = cookie
  await call('/auth/logout', {})
  cookie = old
  assert.equal((await call('/auth/me')).status, 401)
  row.password = credentials.password
  assert.equal((await call('/auth/login', credentials)).status, 200)
})
