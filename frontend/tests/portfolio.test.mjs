import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { demo, resetDemo } from '../src/demo.ts'
import { allocations, dayRate, exampleSeries, periods, summary, recall } from '../src/model.ts'

beforeEach(() => resetDemo())

test('cadastro, conta vazia, vínculo e ajuste da quantidade total', async () => {
  const id = await demo.createUser({
    username: 'Ana',
    email: 'teste@example.com',
    password: 'NAO-PERSISTIR',
  })
  await demo.updateUser(id, { username: 'Maria' })
  assert.equal((await demo.getUser(id)).username, 'Maria')
  assert.equal((await demo.listAccounts(id)).length, 0)
  await demo.createAccount(id, {
    description: 'Investimentos',
    street: 'Endereço descartado',
    number: 10,
  })
  const [account] = await demo.listAccounts(id)
  assert.deepEqual(await demo.listStocks(account.accountId), [])
  const link = (n) => demo.associateStock(account.accountId, { stockid: 'XYZ3', quantity: n })
  await assert.rejects(link(2), /Cadastre/)
  await demo.createStock({ stockId: 'XYZ3', description: 'Empresa teste' })
  await link(2)
  await link(7)
  const rows = await demo.listStocks(account.accountId)
  assert.equal(rows.length, 1)
  assert.equal(rows[0].quantity, 7)
  assert.equal(rows[0].total, rows[0].precoAtual * 7)
  assert.doesNotMatch(recall('sample'), /NAO-PERSISTIR|Endereço descartado/)
  await assert.rejects(demo.deleteUser(id), /contas vinculadas/)
})

test('exclusão sem vínculos e restauração local', async () => {
  const id = await demo.createUser({ username: 'Temporário', email: 'temp@example.com', password: '' })
  await demo.deleteUser(id)
  await assert.rejects(demo.getUser(id), /não encontrado/)
  const orig = await demo.listStocks('c1')
  await demo.associateStock('c1', { stockid: 'VALE3', quantity: 25 })
  assert.notDeepEqual(orig, await demo.listStocks('c1'))
  resetDemo()
  assert.deepEqual(orig, await demo.listStocks('c1'))
})

test('total, percentual diário, valores nulos e comparação de fechamento', async () => {
  const rows = await demo.listStocks('c1')
  const { total, previous, delta, rate } = summary(rows)
  assert.equal(total, 124539.4)
  assert.equal(delta, Math.round((total - previous) * 100) / 100)
  assert.equal(rate, (100 * delta) / previous)
  assert.equal(summary([]).rate, null)
  assert.equal(dayRate({ ...rows[0], possivelFechamento: 0 }), null)
  assert.equal(dayRate({ valorizacao: -0.5, possivelFechamento: 20 }), -2.5)
  for (const period of periods) {
    const series = exampleSeries(total, period)
    assert.equal(series.at(-1), total)
    assert.ok(series.every(Number.isFinite))
  }
})

test('alocação por código ou setor cobre toda a carteira, incluindo Outros', async () => {
  const stocks = await demo.listStocks('c1')
  stocks.push({ ...stocks[5], stockId: 'TEST3', total: 250 })
  for (const bySector of [true, false]) {
    const slices = allocations(stocks, bySector)
    assert.ok(slices.length <= 6)
    assert.ok(Math.abs(slices.reduce((sum, row) => sum + row.share, 0) - 1) < 1e-9)
    assert.equal(
      slices.reduce((sum, row) => sum + row.value, 0),
      summary(stocks).total,
    )
  }
  assert.equal(allocations(stocks, false).at(-1).label, 'Outros')
  assert.equal(allocations(stocks, true).find((x) => x.label === 'Financeiro').value, 42148)
})
