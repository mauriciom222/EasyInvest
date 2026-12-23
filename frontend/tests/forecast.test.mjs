import test from 'node:test'
import assert from 'node:assert/strict'
import { project, aggregate, parseCost } from '../src/forecast.ts'
const a = { stockId: 'A', precoAtual: 40, menorPreco: 36, maiorPreco: 46, quantity: 100 }
test('projeção e custo em centavos', () => {
  assert.equal(parseCost('35,50'), 3550)
  assert.deepEqual(project(a, '36'), { price: 40.5, total: 4050, delta: 50, profit: 450, rate: 12.5 })
  assert.equal(project(a, '42').profit, -150)
  assert.equal(project(a, '').profit, null)
  assert.equal(project(a, '0').profit, null)
})
test('sem inventar preços ou totais parciais', () => {
  assert.equal(project({ ...a, maiorPreco: 39 }), null)
  assert.equal(aggregate([a, { ...a, stockId: 'B' }], (id) => (id === 'A' ? '40' : '')).profit, null)
  assert.equal(aggregate([a, { ...a, quantity: 50 }], () => '41').profit, -75)
  assert.equal(aggregate([a, { ...a, menorPreco: 0 }], () => '41').total, null)
})
