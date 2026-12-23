import { useEffect, useMemo, useState } from 'react'
import { createApi, type User, type Account, type Stock } from './api'
import { demo, demoCatalog, resetDemo } from './demo'
import { message, names, recall, remember } from './model'

export type Page = 'geral' | 'carteira' | 'ativos' | 'contas' | 'usuarios' | 'configuracoes' | 'ajuda'
export type Modal =
  | { kind: 'user'; user?: User }
  | { kind: 'delete' | 'profile'; user: User }
  | { kind: 'position'; code?: string }
  | { kind: 'register'; code?: string }
  | { kind: 'detail'; stock: Stock }
  | { kind: 'account' | 'search' | 'reset' }

function useList<T>(key: string | undefined, read: () => Promise<T[]>) {
  const [count, refresh] = useState(0)
  const [result, set] = useState<{
    key?: string
    data: T[]
    time?: Date
    pending: boolean
    error?: string
  }>({ data: [], pending: false })
  useEffect(() => {
    let current = true
    if (!key) {
      set({ data: [], pending: false })
      return
    }
    set((prev) => ({ data: prev.key === key ? prev.data : [], key, pending: true }))
    read()
      .then((data) => {
        if (current) set({ key, data, pending: false, time: new Date() })
      })
      .catch((err) => {
        if (current) set({ key, data: [], pending: false, error: message(err) })
      })
    return () => {
      current = false
    }
    // A chave inclui a conexão e o identificador do recurso.
  }, [key, count])
  const ready = result.key === key
  return {
    data: ready ? result.data : [],
    pending: !!key && (!ready || result.pending),
    error: ready ? result.error : undefined,
    time: ready ? result.time : undefined,
    reload: () => refresh((v) => v + 1),
  }
}

export function usePortfolio() {
  const [url, setUrl] = useState('/v1')
  const isDemo = !url
  const gateway = useMemo(() => (url ? createApi(url) : demo), [url])
  const [userId, setUserId] = useState(() => (isDemo ? recall('sampleUser') : null))
  const [accountId, setAccountId] = useState(() => (isDemo ? recall('sampleAccount') : null))
  const [version, setVersion] = useState(0)
  const [labels, setLabels] = useState<Record<string, string>>({})
  const [hidden, setHidden] = useState(() => recall('hidden') === '1')
  const [modal, open] = useState<Modal | null>(null)
  const [toast, setToast] = useState('')
  const [page, setPage] = useState<Page>('geral')
  const [menu, setMenu] = useState<'user' | 'account' | null>(null)
  const [mobile, setMobile] = useState(false)
  const source = JSON.stringify([url, version])
  const users = useList<User>(source, () => gateway.listUsers())
  const user = users.data.find((u) => u.userId === userId) ?? users.data[0]
  const accounts = useList<Account>(user ? source + ':' + user.userId : undefined, () =>
    gateway.listAccounts(user.userId),
  )
  const account = accounts.data.find((a) => a.accountId === accountId) ?? accounts.data[0]
  const positions = useList<Stock>(
    account ? source + ':' + user.userId + ':' + account.accountId : undefined,
    () => gateway.listStocks(account.accountId),
  )
  const [prices, setPrices] = useState<Record<string, string>>({})
  function costKey(id: string) {
    return JSON.stringify(['ei.cost', user?.userId, account?.accountId, id])
  }
  function cost(id: string) {
    const key = costKey(id)
    if (key in prices) return prices[key]
    try {
      return sessionStorage.getItem(key) ?? ''
    } catch {
      return ''
    }
  }
  function setCost(id: string, value: string) {
    const key = costKey(id)
    setPrices((prev) => ({ ...prev, [key]: value }))
    try {
      if (value) sessionStorage.setItem(key, value)
      else sessionStorage.removeItem(key)
    } catch {}
  }
  const stocks = [...positions.data].sort((a, b) => b.total - a.total)
  const catalog: Record<string, string> = isDemo ? demoCatalog() : labels
  const description = (code: string) => catalog[code] || names[code] || 'Ação'
  const notify = (text: string) => setToast(text)
  useEffect(() => {
    if (toast) {
      const timeout = setTimeout(() => setToast(''), 4000)
      return () => clearTimeout(timeout)
    }
  }, [toast])
  useEffect(() => {
    if (isDemo && user) remember('sampleUser', user.userId)
    if (isDemo && account) remember('sampleAccount', account.accountId)
  }, [isDemo, user, account])

  function go(next: Page) {
    setPage(next)
    setMenu(null)
    open(null)
    setMobile(false)
    window.scrollTo({ top: 0 })
  }
  function chooseUser(id: string) {
    setUserId(id)
    setAccountId(null)
    go('geral')
  }
  function chooseAccount(id: string) {
    setAccountId(id)
    go('geral')
  }
  function connect(base: string) {
    if (base) createApi(base)
    const saved = remember('api', base)
    setUrl(base)
    setLabels({})
    setUserId(null)
    setAccountId(null)
    setVersion((v) => v + 1)
    go('geral')
    notify(
      saved
        ? base
          ? 'Modo API selecionado.'
          : 'Demonstração ativada.'
        : 'A preferência vale apenas nesta sessão.',
    )
  }
  function reset() {
    resetDemo()
    connect('')
    notify('Dados de demonstração restaurados.')
  }
  function togglePrivacy() {
    remember('hidden', hidden ? '0' : '1')
    setHidden((prev) => !prev)
  }
  function done(text: string) {
    open(null)
    notify(text)
  }
  function reload() {
    if (page === 'usuarios' || !user || users.error) users.reload()
    else if (page === 'contas' || !account) accounts.reload()
    else positions.reload()
  }
  return {
    isDemo,
    url,
    gateway,
    user,
    users,
    account,
    accounts,
    positions,
    stocks,
    cost,
    setCost,
    catalog,
    description,
    setLabels,
    hidden,
    modal,
    open,
    toast,
    notify,
    page,
    menu,
    setMenu,
    mobile,
    setMobile,
    chooseUser,
    chooseAccount,
    connect,
    go,
    togglePrivacy,
    done,
    reset,
    reload,
    setAccountId,
    setUserId,
  }
}
export type Portfolio = ReturnType<typeof usePortfolio>
