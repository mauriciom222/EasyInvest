import assert from 'node:assert/strict'
import test from 'node:test'
import { ApiError, createApi } from '../src/api.ts'

// Cada teste intercepta fetch. Não é necessário iniciar o Spring Boot nem acessar a Brapi.
function server(t, responses) {
  const requests = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const { method, body, cache, headers } = options
    assert.equal(cache, 'no-store')
    assert.equal(headers['Content-Type'], body ? 'application/json' : undefined)
    requests.push([method, url, ...(body ? [JSON.parse(body)] : [])])
    const response = responses.shift()
    assert.ok(response, 'Requisição inesperada')
    return response
  })
  t.after(() => assert.equal(responses.length, 0, 'Ainda há respostas não consumidas'))
  return requests
}

const user = { userId: 'u1', username: 'Teste', email: 'teste@example.com' }
const credentials = { username: user.username, email: user.email, password: 'senha-ficticia' }
const stock = {
  stockId: 'ABCD3',
  quantity: 10,
  precoAtual: 23.1,
  total: 231,
  maiorPreco: 24,
  menorPreco: 23,
  possivelFechamento: 23.5,
  abertura: 23.3,
  valorizacao: -0.4,
}

test('usuários • CRUD, Location, respostas vazias e descarte de campos privados', async (t) => {
  const raw = { ...user, password: 'privado', accounts: [{ accountId: 'a1' }], updatedTimestamp: null }
  const created = { ...user, creationTimestamp: '2026-05-01T07:00:00Z' }
  const requests = server(t, [
    new Response(null, { status: 201, headers: { Location: '/v1/users/u1' } }),
    Response.json([raw]),
    Response.json({ ...raw, ...created }),
    new Response(null, { status: 204 }),
    new Response(null, { status: 204 }),
    new Response(null, { status: 204 }),
  ])
  const api = createApi()
  assert.equal(await api.createUser(credentials), 'u1')
  assert.deepEqual(await api.listUsers(), [user])
  assert.deepEqual(await api.getUser('u1'), created)
  await api.updateUser('u1', { username: 'Novo', password: '', email: 'ignorado' })
  await api.updateUser('u1', { username: 'Novo', password: 'outra' })
  await api.deleteUser('u1')
  assert.deepEqual(requests, [
    ['POST', '/v1/users', credentials],
    ['GET', '/v1/users'],
    ['GET', '/v1/users/u1'],
    ['PUT', '/v1/users/u1', { username: 'Novo' }],
    ['PUT', '/v1/users/u1', { username: 'Novo', password: 'outra' }],
    ['DELETE', '/v1/users/u1'],
  ])
})

test('contas e ações • rotas, nomes dos campos e tipos dos DTOs', async (t) => {
  const base = 'http://localhost:8080/v1'
  const api = createApi(base + '/')
  const account = { description: 'Carteira', street: 'Rua A', number: 20 }
  const listing = [{ accountId: 'a1', description: account.description }]
  const asset = { stockId: 'ABCD3', description: 'Empresa fictícia' }
  const association = { stockid: asset.stockId, quantity: 10 }
  const requests = server(t, [
    new Response(null),
    Response.json(listing),
    new Response(null),
    new Response(null),
    Response.json([stock]),
  ])
  await api.createAccount('u1', account)
  assert.deepEqual(await api.listAccounts('u1'), listing)
  await api.createStock(asset)
  await api.associateStock('a1', association)
  assert.deepEqual(await api.listStocks('a1'), [stock])
  assert.deepEqual(requests, [
    ['POST', base + '/users/u1/accounts', account],
    ['GET', base + '/users/u1/accounts'],
    ['POST', base + '/stocks', asset],
    ['POST', base + '/accounts/a1/stocks', association],
    ['GET', base + '/accounts/a1/stocks'],
  ])
})

test('cadastro • Location absoluto ou indisponível por CORS', async (t) => {
  const base = 'https://api.example.com/app/v1'
  const api = createApi(base)
  server(t, [
    new Response(null, { status: 201, headers: { Location: base + '/users/u2' } }),
    new Response(null, { status: 201 }),
  ])
  assert.equal(await api.createUser(credentials), 'u2')
  assert.equal(await api.createUser(credentials), null)
})

test('falhas HTTP • não repassa detalhes privados do servidor', async (t) => {
  server(t, [new Response('detalhes internos', { status: 404 }), new Response(null, { status: 500 })])
  const api = createApi()
  await assert.rejects(api.associateStock('a1', { stockid: 'ABCD3', quantity: 1 }), (error) => {
    assert.ok(error instanceof ApiError)
    assert.equal(error.status, 404)
    assert.match(error.message, /cadastre/)
    assert.doesNotMatch(error.message, /detalhes internos/)
    return true
  })
  await assert.rejects(api.listStocks('a1'), /Brapi/)
})

test('rejeita HTML, JSON truncado e cotações inválidas sem fabricar valores', async (t) => {
  server(t, [
    new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } }),
    new Response('[{'),
    Response.json([{ ...stock, precoAtual: null }]),
  ])
  const api = createApi()
  await assert.rejects(api.createStock({ stockId: 'TEST3', description: 'Teste' }), /formato/)
  await assert.rejects(api.listUsers(), /formato/)
  await assert.rejects(api.listStocks('a1'), /formato/)
})

test('tempo limite • cancela a escrita sem repeti-la automaticamente', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const fetchMock = t.mock.method(
    globalThis,
    'fetch',
    (_, { signal }) =>
      new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason))),
  )
  const pending = createApi().createUser(credentials)
  t.mock.timers.tick(20_000)
  await assert.rejects(pending, /Tempo de resposta.*antes de reenviar/)
  assert.equal(fetchMock.mock.calls.length, 1)
})

test('configuração • bloqueia protocolos inseguros e credenciais na URL', () => {
  for (const base of [
    '//example.com',
    'file:///v1',
    'http://example.com/v1',
    'https://user:pass@example.com',
  ]) {
    assert.throws(() => createApi(base), ApiError)
  }
})
