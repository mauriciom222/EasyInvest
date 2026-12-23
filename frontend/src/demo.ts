import type { Account, Gateway, Stock, User } from './api.ts'
import { names, recall, remember, inCents } from './model.ts'

type DemoData = {
  users: User[]
  accounts: (Account & { owner: string })[]
  positions: Record<string, Record<string, number>>
  catalog: Record<string, string>
}
const initial: DemoData = {
  users: [
    {
      userId: 'u1',
      username: 'Rafael Martins',
      email: 'rafael@example.com',
      creationTimestamp: '2025-09-10T13:00:00Z',
    },
    {
      userId: 'u2',
      username: 'Ana Oliveira',
      email: 'ana@example.com',
      creationTimestamp: '2025-11-06T14:00:00Z',
    },
  ],
  accounts: [
    { owner: 'u1', accountId: 'c1', description: 'Conta principal' },
    { owner: 'u1', accountId: 'c2', description: 'Longo prazo' },
    { owner: 'u2', accountId: 'c3', description: 'Investimentos' },
  ],
  positions: {
    c1: { PETR4: 900, VALE3: 460, ITUB4: 600, WEGE3: 360, BBAS3: 450, B3SA3: 700 },
    c2: { BBAS3: 250, ABEV3: 340, ITSA4: 210, WEGE3: 130 },
    c3: { VALE3: 90, ITUB4: 75, EGIE3: 110 },
  },
  catalog: { ...names },
}

const prices: Record<string, [number, number]> = {
  PETR4: [38.62, 37.73],
  VALE3: [63.45, 64.21],
  ITUB4: [35.82, 35.28],
  WEGE3: [51.24, 50.01],
  BBAS3: [27.36, 27.58],
  B3SA3: [11.92, 11.83],
  ABEV3: [12.51, 12.62],
  ITSA4: [10.33, 10.05],
  EGIE3: [42.05, 42.15],
}
function sampleStock(stockId: string, quantity: number): Stock {
  const code = Array.from(stockId).reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 65536, 0)
  const [current, previous] = prices[stockId] ?? [
    10 + (code % 75),
    10 + (code % 75) + ((code % 13) - 7) / 10,
  ]
  return {
    stockId,
    quantity,
    precoAtual: current,
    total: inCents(current * quantity) / 100,
    possivelFechamento: previous,
    abertura: inCents((current + previous * 3) / 4) / 100,
    menorPreco: inCents(Math.min(current, previous) * 0.992) / 100,
    maiorPreco: inCents(Math.max(current, previous) * 1.008) / 100,
    valorizacao: inCents(current - previous) / 100,
  }
}

function read(): DemoData {
  try {
    const data = JSON.parse(recall('sample') ?? 'null')
    if (data?.users && data.accounts && data.catalog && data.positions) return data
  } catch {
    /* Dados locais inválidos. Recomeçar com os exemplos. */
  }
  return structuredClone(initial)
}
function save(db: DemoData) {
  remember('sample', JSON.stringify(db))
}
export function resetDemo() {
  save(initial)
}
export function demoCatalog(): Record<string, string> {
  return read().catalog
}
const uid = () =>
  globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2)
function findUser(db: DemoData, id: string) {
  const user = db.users.find((u) => u.userId === id)
  if (!user) throw new Error('Usuário não encontrado.')
  return user
}
function findAccount(db: DemoData, id: string) {
  if (!db.accounts.some((a) => a.accountId === id)) throw new Error('Conta não encontrada.')
  return db.positions[id]
}

export const demo: Gateway = {
  async listUsers() {
    return read().users
  },
  async getUser(id) {
    return findUser(read(), id)
  },
  async createUser({ username, email }) {
    const db = read()
    if (db.users.some((u) => u.email.toLowerCase() === email.toLowerCase()))
      throw new Error('Este e-mail já está em uso.')
    const userId = uid()
    db.users.push({ userId, username, email, creationTimestamp: new Date().toISOString() })
    save(db)
    return userId
  },
  async updateUser(id, { username }) {
    const db = read()
    Object.assign(findUser(db, id), { username, updatedTimestamp: new Date().toISOString() })
    save(db)
  },
  async deleteUser(id) {
    const db = read()
    if (db.accounts.some((a) => a.owner === id))
      throw new Error('Este usuário possui contas vinculadas e não pode ser excluído.')
    db.users = db.users.filter((u) => u.userId !== id)
    save(db)
  },
  async listAccounts(owner) {
    const db = read()
    findUser(db, owner)
    return db.accounts
      .filter((a) => a.owner === owner)
      .map(({ accountId, description }) => ({ accountId, description }))
  },
  async createAccount(owner, { description }) {
    const db = read()
    findUser(db, owner)
    const accountId = uid()
    db.accounts.push({ accountId, description, owner })
    db.positions[accountId] = {}
    save(db)
  },
  async listStocks(id) {
    return Object.entries(findAccount(read(), id)).map(([ticker, quantity]) =>
      sampleStock(ticker, quantity),
    )
  },
  async createStock({ stockId, description }) {
    const db = read()
    db.catalog[stockId] = description
    save(db)
  },
  async associateStock(id, { stockid, quantity }) {
    const db = read()
    const positions = findAccount(db, id)
    if (!Object.hasOwn(db.catalog, stockid))
      throw new Error('Cadastre o ativo antes de vinculá-lo à conta.')
    positions[stockid] = quantity
    save(db)
  },
}
