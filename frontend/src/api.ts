export interface User {
  userId: string
  username: string
  email: string
  creationTimestamp?: string
  updatedTimestamp?: string
}

export interface Account {
  accountId: string
  description: string
}

export interface Stock {
  stockId: string
  quantity: number
  precoAtual: number
  total: number
  maiorPreco: number
  menorPreco: number
  /** O AccountService usa regularMarketPreviousClose neste campo. */
  possivelFechamento: number
  abertura: number
  /** Variação em reais por ação, sem conversão em percentual. */
  valorizacao: number
}

export type Gateway = {
  listUsers(): Promise<User[]>
  getUser(id: string): Promise<User>
  createUser(body: { username: string; email: string; password: string }): Promise<string | null>
  updateUser(id: string, body: { username: string; password?: string }): Promise<void>
  deleteUser(id: string): Promise<void>
  listAccounts(userId: string): Promise<Account[]>
  createAccount(
    userId: string,
    body: { description: string; street: string; number: number },
  ): Promise<void>
  createStock(body: { stockId: string; description: string }): Promise<void>
  listStocks(accountId: string): Promise<Stock[]>
  associateStock(accountId: string, body: { stockid: string; quantity: number }): Promise<void>
}

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status = 0) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

function checkBase(base: string) {
  const value = base.trim()
  const invalid = new ApiError('Use um caminho como /v1 ou a URL da API com HTTPS ou HTTP local.')
  if (!value || /[?#\\\s]/.test(value) || value.startsWith('//')) throw invalid
  if (!/^[a-z][\w+.-]*:/i.test(value)) return value.replace(/\/+$/, '')
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw invalid
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (
    url.username ||
    url.password ||
    !(url.protocol === 'https:' || (local && url.protocol === 'http:'))
  ) {
    throw invalid
  }
  return url.href.replace(/\/+$/, '')
}

function httpError(status: number, method: string, path: string) {
  let message = 'Não foi possível concluir a operação.'
  if (status === 400 || status === 422) message = 'Confira os dados informados.'
  else if (status === 401 || status === 403) message = 'A API negou o acesso.'
  else if (status === 404 && path.endsWith('/stocks') && method === 'POST') {
    message = 'Conta ou ativo não encontrado. Confira a conta e cadastre o código antes de vinculá-lo.'
  } else if (status === 404) message = 'Registro ou rota não encontrado. Confira o endereço da API.'
  else if (status === 409)
    message = 'Há um conflito com um registro existente. Confira os vínculos e os dados.'
  else if (status === 429) message = 'Limite de consultas atingido. Tente novamente em alguns minutos.'
  else if (status >= 500 && path.endsWith('/stocks') && method === 'GET') {
    message = 'Falha na consulta da carteira. Verifique o servidor e a integração com a Brapi.'
  } else if (status >= 500) message = 'Falha no servidor. Verifique se o Spring Boot está em execução.'
  return new ApiError(`${message} (HTTP ${status})`, status)
}

function invalidData(): never {
  throw new ApiError(
    'A API retornou dados em formato inesperado. Confira o endereço e a resposta do servidor.',
  )
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalidData()
  return value as Record<string, unknown>
}

function stringField(value: unknown) {
  if (typeof value !== 'string') invalidData()
  return value
}

function numberField(value: unknown) {
  if (typeof value !== 'number' || !Number.isFinite(value)) invalidData()
  return value
}

function list<T>(value: unknown, convert: (row: unknown) => T): T[] {
  if (!Array.isArray(value)) invalidData()
  return value.map(convert)
}

// A entidade User do servidor pode incluir senha e relacionamentos bidirecionais.
// Apenas os campos públicos deste contrato chegam ao estado da interface.
function readUser(value: unknown): User {
  const data = record(value)
  const user = {
    userId: stringField(data.userId),
    username: stringField(data.username),
    email: stringField(data.email),
  }
  return {
    ...user,
    ...(typeof data.creationTimestamp === 'string' && { creationTimestamp: data.creationTimestamp }),
    ...(typeof data.updatedTimestamp === 'string' && { updatedTimestamp: data.updatedTimestamp }),
  }
}

function readAccount(value: unknown): Account {
  const data = record(value)
  return { accountId: stringField(data.accountId), description: stringField(data.description) }
}

function readStock(value: unknown): Stock {
  const data = record(value)
  if (!Number.isInteger(data.quantity)) invalidData()
  return {
    stockId: stringField(data.stockId),
    quantity: numberField(data.quantity),
    precoAtual: numberField(data.precoAtual),
    total: numberField(data.total),
    maiorPreco: numberField(data.maiorPreco),
    menorPreco: numberField(data.menorPreco),
    possivelFechamento: numberField(data.possivelFechamento),
    abertura: numberField(data.abertura),
    valorizacao: numberField(data.valorizacao),
  }
}

export function createApi(base = '/v1'): Gateway {
  const root = checkBase(base)

  async function request(path: string, method = 'GET', body?: object) {
    const controller = new AbortController()
    // O servidor consulta a Brapi várias vezes por posição. Evite repetir escritas.
    const quoting = method === 'GET' && path.endsWith('/stocks')
    const timer = setTimeout(() => controller.abort(), quoting ? 60_000 : 20_000)
    try {
      const response = await fetch(root + path, {
        method,
        signal: controller.signal,
        cache: 'no-store',
        redirect: 'error',
        headers: { Accept: 'application/json', ...(body && { 'Content-Type': 'application/json' }) },
        ...(body && { body: JSON.stringify(body) }),
      })
      if (response.status === 401 && typeof window !== 'undefined')
        window.dispatchEvent(new Event('expired'))
      if (!response.ok) throw httpError(response.status, method, path)
      if (response.headers.get('content-type')?.includes('text/html')) invalidData()
      const data: unknown = method === 'GET' ? await response.json() : null
      return { data, location: response.headers.get('Location') }
    } catch (error) {
      if (error instanceof ApiError) throw error
      if (error instanceof SyntaxError) invalidData()
      const timeout =
        controller.signal.aborted || (error instanceof Error && error.name === 'AbortError')
      const message = timeout
        ? 'Tempo de resposta da API esgotado.'
        : 'Sem conexão com a API. Confira o endereço, o servidor e a configuração de CORS.'
      throw new ApiError(
        method === 'GET' ? message : message + ' Verifique o resultado antes de reenviar.',
      )
    } finally {
      clearTimeout(timer)
    }
  }

  const userPath = (id: string) => '/users/' + encodeURIComponent(id)
  const stocksPath = (id: string) => '/accounts/' + encodeURIComponent(id) + '/stocks'
  return {
    async listUsers() {
      return list((await request('/users')).data, readUser)
    },
    async getUser(id) {
      return readUser((await request(userPath(id))).data)
    },
    async createUser({ username, email, password }) {
      const { location } = await request('/users', 'POST', { username, email, password })
      // CORS pode ocultar Location. Nesse caso o chamador recarrega a lista.
      return location?.match(/\/users\/([^/?#]+)\/?(?:[?#].*)?$/)?.[1] ?? null
    },
    async updateUser(id, { username, password }) {
      await request(userPath(id), 'PUT', { username, ...(password && { password }) })
    },
    async deleteUser(id) {
      await request(userPath(id), 'DELETE')
    },
    async listAccounts(userId) {
      return list((await request(userPath(userId) + '/accounts')).data, readAccount)
    },
    async createAccount(userId, { description, street, number }) {
      await request(userPath(userId) + '/accounts', 'POST', { description, street, number })
    },
    async createStock({ stockId, description }) {
      await request('/stocks', 'POST', { stockId, description })
    },
    async listStocks(accountId) {
      return list((await request(stocksPath(accountId))).data, readStock)
    },
    async associateStock(accountId, { stockid, quantity }) {
      // O DTO da associação usa stockid. O de cadastro usa stockId.
      await request(stocksPath(accountId), 'POST', { stockid, quantity })
    },
  }
}
