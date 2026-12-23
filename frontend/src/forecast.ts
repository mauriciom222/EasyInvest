import type { Stock } from './api.ts'

export function parseCost(text: string) {
  const v = text.trim()
  if (!/^\d{1,9}([,.]\d{1,2})?$/.test(v)) return null
  const [whole, frac = ''] = v.replace(',', '.').split('.')
  return Number(whole) * 100 + Number(frac.padEnd(2, '0')) || null
}

// Centavos por ação. Cenário hipotético de retorno parcial ao meio da faixa observada.
export function project(s: Stock, cost = '') {
  const { menorPreco: low, maiorPreco: high, precoAtual: p, quantity: q } = s
  if (
    ![low, high, p].every(Number.isFinite) ||
    low <= 0 ||
    p < low ||
    p > high ||
    !Number.isSafeInteger(q) ||
    q <= 0
  )
    return null
  const price = Math.round((2 * p + low + high) * 25 + 1e-8)
  const basis = parseCost(cost)
  const total = price * q
  if (!Number.isSafeInteger(total) || !price) return null
  return {
    price: price / 100,
    total: total / 100,
    delta: ((price - Math.round(p * 100)) * q) / 100,
    profit: basis && Number.isSafeInteger(basis * q) ? ((price - basis) * q) / 100 : null,
    rate: basis ? ((price - basis) * 100) / basis : null,
  }
}

export function aggregate(stocks: Stock[], cost: (id: string) => string) {
  const rows = stocks.map((s) => project(s, cost(s.stockId)))
  const missing = rows.filter((r) => !r).length
  const incomplete = rows.filter((r) => r?.profit == null).length
  function sum(k: 'total' | 'delta' | 'profit') {
    return rows.reduce((n, r) => n + Math.round((r?.[k] ?? 0) * 100), 0) / 100
  }
  return {
    missing,
    incomplete,
    total: missing ? null : sum('total'),
    delta: missing ? null : sum('delta'),
    profit: incomplete ? null : sum('profit'),
  }
}
