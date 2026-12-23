import { project, parseCost } from './forecast.ts'
import type { Stock } from './api.ts'

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2, minimumFractionDigits: 2 })
export const money = (value: number, hide = false) => (hide ? 'R$ •••••' : currency.format(value))
export const percent = (value: number | null) => (value === null ? '—' : decimal.format(value) + '%')
export const qty = (n: number) => n.toLocaleString('pt-BR')
export const inCents = (n: number) => Math.round(n * 100)
export const calcRate = (delta: number, base: number) => (base > 0 ? (100 * delta) / base : null)
export const dayRate = (stock: Stock) => calcRate(stock.valorizacao, stock.possivelFechamento)
export const message = (e: unknown) =>
  e instanceof Error ? e.message : 'Algo deu errado. Tente novamente.'
export const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

export function summary(stocks: Stock[]) {
  const total = stocks.reduce((sum, s) => sum + inCents(s.total), 0) / 100
  const previous = stocks.reduce((sum, s) => sum + inCents(s.possivelFechamento * s.quantity), 0) / 100
  const delta = stocks.reduce((sum, s) => sum + inCents(s.valorizacao * s.quantity), 0) / 100
  return { total, previous, delta, rate: calcRate(delta, previous) }
}

export const names: Record<string, string> = {
  PETR4: 'Petrobras',
  PETR3: 'Petrobras',
  VALE3: 'Vale',
  ITUB4: 'Itaú Unibanco',
  WEGE3: 'WEG',
  BBAS3: 'Banco do Brasil',
  B3SA3: 'B3',
  ABEV3: 'Ambev',
  MGLU3: 'Magazine Luiza',
  BBDC4: 'Bradesco',
  ITSA4: 'Itaúsa',
  ELET3: 'Eletrobras',
  EGIE3: 'Engie Brasil',
  SUZB3: 'Suzano',
  VIVT3: 'Vivo',
  RENT3: 'Localiza',
}
export const sectors: Record<string, string> = {
  PETR4: 'Petróleo e gás',
  PETR3: 'Petróleo e gás',
  VALE3: 'Mineração',
  ITUB4: 'Financeiro',
  WEGE3: 'Indústria',
  BBAS3: 'Financeiro',
  B3SA3: 'Financeiro',
  ABEV3: 'Bebidas',
  MGLU3: 'Varejo',
  BBDC4: 'Financeiro',
  ITSA4: 'Financeiro',
  ELET3: 'Energia',
  EGIE3: 'Energia',
  SUZB3: 'Papel e celulose',
  VIVT3: 'Telecomunicações',
  RENT3: 'Locação',
}

export function allocations(stocks: Stock[], bySector: boolean) {
  const sums = new Map<string, number>()
  for (const s of stocks) {
    const label = bySector ? (sectors[s.stockId] ?? 'Sem setor') : s.stockId
    sums.set(label, (sums.get(label) ?? 0) + inCents(s.total))
  }
  const sorted = Array.from(sums, ([label, value]) => ({ label, value })).sort(
    (a, b) => b.value - a.value,
  )
  if (sorted.length > 6)
    sorted.push({ label: 'Outros', value: sorted.splice(5).reduce((sum, item) => sum + item.value, 0) })
  const total = sorted.reduce((sum, v) => sum + v.value, 0)
  return sorted.map((row) => ({
    label: row.label,
    share: total > 0 ? row.value / total : 0,
    value: row.value / 100,
  }))
}

// A interface continua utilizável com armazenamento bloqueado. Só a demonstração
// e as preferências de conexão são persistidas, nunca respostas de usuários da API.
const temporary = new Map<string, string>()
export function recall(key: string) {
  if (temporary.has(key)) return temporary.get(key) ?? null
  try {
    return window.localStorage.getItem('ei.v1.' + key)
  } catch {
    return null
  }
}
export function remember(key: string, value: string) {
  try {
    window.localStorage.setItem('ei.v1.' + key, value)
    temporary.delete(key)
    return true
  } catch {
    temporary.set(key, value)
    return false
  }
}

export const periods = ['1S', '1M', '3M', '6M', '1A'] as const
export type Period = (typeof periods)[number]

// Série ilustrativa, utilizada somente no modo demonstração. O ponto final
// acompanha a soma atual e o início determina o comparativo do intervalo.
export function exampleSeries(total: number, period: Period, seed = 1) {
  const factor = { '1S': 0.0278, '1M': 0.0842, '3M': 0.1251, '6M': 0.1987, '1A': 0.2916 }[period]
  const anchors = [
    0, 0.035, 0.17, 0.12, 0.29, 0.23, 0.19, 0.055, 0.13, 0.09, 0.16, 0.36, 0.32, 0.47, 0.4, 0.51, 0.59,
    0.52, 0.48, 0.3, 0.39, 0.34, 0.48, 0.45, 0.63, 0.61, 0.74, 0.89, 0.77, 0.84, 0.67, 0.69, 0.62, 0.73,
    0.7, 0.8, 0.84, 0.99, 0.91, 0.87, 1,
  ]
  const base = inCents(total / (1 + factor)) / 100
  const span = total - base
  let state = seed * 167 + periods.indexOf(period) * 155
  const random = () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647 - 0.5
  }
  const values = anchors.map((v, idx) =>
    idx === 0 || idx === anchors.length - 1 ? v : v + (period === '1M' ? 0 : 0.26 * random()),
  )
  const steps = period === '1S' ? 1 : period === '1M' ? 2 : 3
  const series = [base]
  for (let i = 1; i < values.length; i++) {
    for (let j = 1; j <= steps; j++) {
      const pos = values[i - 1] + ((values[i] - values[i - 1]) * j) / steps
      series.push(inCents(base + span * (pos + (j === steps ? 0 : 0.09 * random()))) / 100)
    }
  }
  series[series.length - 1] = total
  return series
}

// A planilha CSV contém apenas valores visíveis da posição atual.
export function exportHoldings(stocks: Stock[], cost: (id: string) => string) {
  const quote = (s: string) => '"' + (/^[=+@\-\s]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
  const num = (n: number) => n.toFixed(2).replace('.', ',')
  const fmt = (n: number | null | undefined) => (n == null ? '' : num(n))
  const rows = stocks.map((s) => {
    const f = project(s, cost(s.stockId))
    const basis = parseCost(cost(s.stockId))
    return [
      quote(s.stockId),
      s.quantity,
      num(s.precoAtual),
      num(s.total),
      num(s.valorizacao),
      num(s.abertura),
      num(s.menorPreco),
      num(s.maiorPreco),
      num(s.possivelFechamento),
      fmt(f?.price),
      fmt(f?.total),
      fmt(f?.delta),
      basis ? num(basis / 100) : '',
      fmt(f?.profit),
      fmt(f?.rate),
    ].join(';')
  })
  const header =
    'Ativo;Quantidade;Preço atual;Valor total;Variação por ação;Abertura;Mínima;Máxima;Fechamento anterior;Fechamento simulado;Posição simulada;Variação sobre atual;Preço médio;Resultado bruto simulado;Retorno simulado (%)'
  const blob = new Blob(['\uFEFF' + [header, ...rows].join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'carteira-' + new Date().toISOString().slice(0, 10) + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
