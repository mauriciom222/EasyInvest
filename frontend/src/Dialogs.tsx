import { ProjectionDetail } from './ProjectionPanel'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  ArrowRight,
  Check,
  ChevronRight,
  Landmark,
  LoaderCircle,
  Plus,
  Search,
  TriangleAlert,
  Users,
  X,
} from 'lucide-react'
import { message, money, qty, dayRate, normalize, initials, summary, percent } from './model'
import type { Modal, Portfolio } from './store'
import type { User } from './api'
import { Rate } from './Visuals'
import { StockLabel } from './Portfolio'

function SearchResults({ store: s }: { store: Portfolio }) {
  const [text, setText] = useState('')
  const query = normalize(text)
  const match = (str: string) => normalize(str).includes(query)
  const codes = Array.from(new Set([...s.stocks.map((row) => row.stockId), ...Object.keys(s.catalog)]))
    .filter((code) => match(code + ' ' + s.description(code)))
    .slice(0, 6)
  const users = s.users.data.filter((u) => match(u.username + ' ' + u.email)).slice(0, 4)
  const accounts = s.accounts.data.filter((a) => match(a.description)).slice(0, 6)
  return (
    <>
      <label className="field-search big">
        <Search size={18} />
        <input
          autoFocus
          type="search"
          placeholder="Buscar ativos, contas ou usuários"
          aria-label="Termo de busca"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <div className="results">
        {!!codes.length && <h4>Ativos</h4>}
        {codes.map((code) => (
          <button
            key={code}
            onClick={() => {
              const row = s.stocks.find((v) => v.stockId === code)
              if (row) s.open({ kind: 'detail', stock: row })
              else if (s.account) s.open({ kind: 'position', code })
              else s.go(s.user ? 'contas' : 'usuarios')
            }}
          >
            <StockLabel code={code} store={s} />
            <ChevronRight size={17} />
          </button>
        ))}
        {!!accounts.length && <h4>Contas</h4>}
        {accounts.map((a) => (
          <button key={a.accountId} onClick={() => s.chooseAccount(a.accountId)}>
            <Landmark size={17} />
            <span>{a.description}</span>
            <ChevronRight size={17} />
          </button>
        ))}
        {!!users.length && <h4>Usuários</h4>}
        {users.map((u) => (
          <button key={u.userId} onClick={() => s.chooseUser(u.userId)}>
            <Users size={17} />
            <span>{u.username}</span>
            <ChevronRight size={17} />
          </button>
        ))}
        {!users.length && !accounts.length && !codes.length && (
          <p className="no-result">Nenhum resultado.</p>
        )}
      </div>
    </>
  )
}

function Profile({ store: s, user }: { store: Portfolio; user: User }) {
  const [data, setData] = useState<User>()
  const [error, setError] = useState('')
  useEffect(() => {
    let valid = true
    s.gateway
      .getUser(user.userId)
      .then((res) => {
        if (valid) setData(res)
      })
      .catch((err) => {
        if (valid) setError(message(err))
      })
    return () => {
      valid = false
    }
  }, [s.gateway, user.userId])
  if (error)
    return (
      <p className="error" role="alert">
        {error}
      </p>
    )
  if (!data) return <p className="hint">Consultando cadastro…</p>
  return (
    <>
      <div className="profile-line">
        <i className="avatar">{initials(data.username)}</i>
        <div>
          <b>{data.username}</b>
          <small>{data.email}</small>
        </div>
      </div>
      <div className="facts">
        <div className="wide">
          Identificador<b>{data.userId}</b>
        </div>
        {data.creationTimestamp && (
          <div>
            Criado em<b>{new Date(data.creationTimestamp).toLocaleDateString('pt-BR')}</b>
          </div>
        )}
        {data.updatedTimestamp && (
          <div>
            Atualizado em<b>{new Date(data.updatedTimestamp).toLocaleDateString('pt-BR')}</b>
          </div>
        )}
      </div>
      <div className="form-actions">
        <button className="button" onClick={() => s.open({ kind: 'user', user: data })}>
          Editar
        </button>
        <button className="button primary" onClick={() => s.chooseUser(data.userId)}>
          Ver carteira
          <ArrowRight size={16} />
        </button>
      </div>
    </>
  )
}

export function Dialogs({ store: s, modal: m }: { store: Portfolio; modal: Modal }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [code, setCode] = useState('code' in m ? (m.code ?? '') : '')
  const [create, setCreate] = useState(false)
  const existing = s.stocks.find((row) => row.stockId === code)
  const known = Object.hasOwn(s.catalog, code) || !!existing
  const close = () => {
    if (!busy) s.open(null)
  }
  const title = {
    user: m.kind === 'user' && m.user ? 'Editar usuário' : 'Novo usuário',
    delete: 'Excluir usuário?',
    account: 'Nova conta',
    profile: 'Dados do usuário',
    detail: 'Detalhes do ativo',
    search: 'Busca rápida',
    reset: 'Restaurar demonstração?',
    position: existing ? 'Ajustar quantidade' : 'Adicionar ativo',
    register: 'Cadastrar ativo',
  }[m.kind]
  useEffect(() => {
    const node = ref.current!
    node.showModal()
    const input = node.querySelector<HTMLInputElement>('input:not([readonly])')
    input?.focus()
    return () => node.close()
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const fd = new FormData(event.currentTarget)
    const field = (key: string) => String(fd.get(key) ?? '').trim()
    const required = (key: string) => {
      const val = field(key)
      if (!val) throw new Error('Preencha os campos obrigatórios.')
      return val
    }
    const integer = (key: string) => {
      const num = Number(required(key))
      if (!Number.isSafeInteger(num) || num < 1 || num > 2147483647)
        throw new Error('Informe um número inteiro entre 1 e 2.147.483.647.')
      return num
    }
    setBusy(true)
    setError('')
    try {
      switch (m.kind) {
        case 'delete':
          await s.gateway.deleteUser(m.user.userId)
          if (s.user?.userId === m.user.userId) {
            s.setUserId(null)
            s.setAccountId(null)
          }
          s.users.reload()
          s.done('Usuário excluído.')
          break
        case 'user': {
          const username = required('username')
          const password = String(fd.get('password') ?? '')
          if (!s.isDemo && (!m.user || password) && !password.trim())
            throw new Error('Informe uma senha válida.')
          if (m.user) {
            await s.gateway.updateUser(m.user.userId, { username, ...(password && { password }) })
          } else {
            const newId = await s.gateway.createUser({ username, email: required('email'), password })
            if (newId) {
              s.setUserId(newId)
              s.setAccountId(null)
            }
          }
          s.users.reload()
          s.done(m.user ? 'Cadastro atualizado.' : 'Usuário cadastrado.')
          break
        }
        case 'account':
          if (!s.user) throw new Error('Selecione um usuário.')
          await s.gateway.createAccount(s.user.userId, {
            description: required('description'),
            street: required('street'),
            number: integer('number'),
          })
          s.accounts.reload()
          s.done('Conta criada.')
          s.go('contas')
          break
        case 'register':
        case 'position': {
          const register = m.kind === 'register' || (create && !known)
          if (!/^[A-Z0-9][A-Z0-9.\-]{1,19}$/.test(code))
            throw new Error('Confira o código do ativo. Exemplo: PETR4.')
          if (register) {
            const description = required('description')
            await s.gateway.createStock({ stockId: code, description })
            s.setLabels((prev) => ({ ...prev, [code]: description }))
            if (m.kind === 'register') {
              s.done('Ativo cadastrado.')
              break
            }
            setCreate(false)
          }
          if (!s.account) throw new Error('Selecione uma conta.')
          try {
            await s.gateway.associateStock(s.account.accountId, {
              stockid: code,
              quantity: integer('quantity'),
            })
          } catch (err) {
            if (register) throw new Error('Cadastro concluído, mas o vínculo falhou. ' + message(err))
            throw err
          }
          s.positions.reload()
          s.done(existing ? 'Quantidade atualizada.' : 'Ativo adicionado à carteira.')
          break
        }
        case 'reset':
          s.reset()
          break
      }
    } catch (err) {
      setError(message(err))
    } finally {
      setBusy(false)
    }
  }

  const label =
    m.kind === 'user'
      ? m.user
        ? 'Salvar alterações'
        : 'Cadastrar usuário'
      : m.kind === 'account'
        ? 'Criar conta'
        : m.kind === 'delete'
          ? 'Excluir usuário'
          : m.kind === 'reset'
            ? 'Restaurar'
            : m.kind === 'register'
              ? 'Cadastrar ativo'
              : existing
                ? 'Salvar quantidade'
                : create && !known
                  ? 'Cadastrar e adicionar'
                  : 'Adicionar ativo'
  const detail = m.kind === 'detail' ? m.stock : null
  const total = summary(s.stocks).total
  const isForm = !['detail', 'profile', 'search'].includes(m.kind)
  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-title"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-body">
        <div className="spread">
          <h2 id="modal-title">{title}</h2>
          <button type="button" disabled={busy} className="icon-btn" aria-label="Fechar" onClick={close}>
            <X size={20} />
          </button>
        </div>
        {m.kind === 'search' && <SearchResults store={s} />}
        {m.kind === 'profile' && <Profile store={s} user={m.user} />}
        {detail && (
          <>
            <div className="detail-head spread">
              <StockLabel store={s} code={detail.stockId} />
              <Rate value={dayRate(detail)} hide={s.hidden} />
            </div>
            <div className="facts">
              {[
                ['Valor total', money(detail.total)],
                ['Quantidade', qty(detail.quantity)],
                ['Preço atual', money(detail.precoAtual)],
                ['Variação por ação', money(detail.valorizacao)],
                ['Abertura', money(detail.abertura)],
                ['Fechamento anterior', money(detail.possivelFechamento)],
                ['Mínima do dia', money(detail.menorPreco)],
                ['Máxima do dia', money(detail.maiorPreco)],
                ['Participação', percent(total ? (100 * detail.total) / total : null)],
                ['Conta', s.account?.description],
              ].map(([key, value]) => (
                <div key={key}>
                  {key}
                  <b>{s.hidden && key !== 'Conta' ? '••••' : value}</b>
                </div>
              ))}
            </div>
            <ProjectionDetail store={s} stock={detail} />{' '}
            <div className="form-actions">
              <button className="button" onClick={close}>
                Fechar
              </button>
              <button
                className="button primary"
                onClick={() => s.open({ kind: 'position', code: detail.stockId })}
              >
                Ajustar quantidade
              </button>
            </div>
          </>
        )}
        {isForm && (
          <form onSubmit={submit}>
            <fieldset disabled={busy}>
              {m.kind === 'user' && (
                <>
                  <label>
                    Nome de usuário
                    <input
                      name="username"
                      required
                      maxLength={100}
                      defaultValue={m.user?.username}
                      placeholder="Nome e sobrenome"
                      autoComplete="off"
                    />
                  </label>
                  <label>
                    E-mail
                    <input
                      type="email"
                      name="email"
                      disabled={!!m.user}
                      required
                      maxLength={180}
                      defaultValue={m.user?.email}
                      placeholder="nome@exemplo.com"
                      autoComplete="off"
                    />
                  </label>
                  {!s.isDemo && (
                    <label>
                      {m.user ? 'Nova senha (opcional)' : 'Senha'}
                      <input
                        type="password"
                        name="password"
                        required={!m.user}
                        maxLength={128}
                        autoComplete="new-password"
                        placeholder={
                          m.user ? 'Deixe em branco para manter' : 'Informe uma senha de teste'
                        }
                      />
                    </label>
                  )}
                  <p className="hint">
                    {s.isDemo
                      ? 'Use dados fictícios. Os cadastros de demonstração ficam neste navegador.'
                      : 'Use apenas dados e senhas de teste. O servidor fornecido ainda não protege as senhas.'}
                  </p>
                </>
              )}
              {m.kind === 'account' && (
                <>
                  <p className="hint">Titular · {s.user?.username}</p>
                  <label>
                    Nome da conta
                    <input
                      name="description"
                      required
                      maxLength={100}
                      placeholder="Ex. Investimentos de longo prazo"
                    />
                  </label>
                  <div className="address">
                    <label>
                      Rua de cobrança
                      <input name="street" required maxLength={160} placeholder="Ex. Rua das Flores" />
                    </label>
                    <label>
                      Número
                      <input
                        name="number"
                        type="number"
                        inputMode="numeric"
                        required
                        min="1"
                        max="2147483647"
                        placeholder="100"
                      />
                    </label>
                  </div>
                  {s.isDemo && (
                    <p className="hint">
                      Utilize um endereço de exemplo. O endereço não é salvo na demonstração.
                    </p>
                  )}
                </>
              )}
              {m.kind === 'delete' && (
                <p>
                  Excluir o cadastro de <b>{m.user.username}</b> ({m.user.email})? Essa ação é
                  permanente.
                </p>
              )}
              {m.kind === 'reset' && (
                <p>
                  Os cadastros e as alterações da demonstração neste navegador serão substituídos pelos
                  exemplos iniciais.
                </p>
              )}
              {(m.kind === 'position' || m.kind === 'register') && (
                <>
                  {m.kind === 'position' && (
                    <p className="account-tag">
                      <Landmark size={17} />
                      {s.account?.description}
                    </p>
                  )}
                  <label>
                    Código do ativo
                    <input
                      name="ticker"
                      required
                      value={code}
                      onChange={(e) => {
                        setCode(e.target.value.toUpperCase().trim())
                        setError('')
                      }}
                      maxLength={20}
                      list={m.kind === 'position' ? 'tickers' : undefined}
                      autoComplete="off"
                      placeholder="Ex. PETR4"
                      readOnly={!!m.code}
                    />
                    <datalist id="tickers">
                      {Array.from(
                        new Set([...Object.keys(s.catalog), ...s.stocks.map((x) => x.stockId)]),
                      ).map((v) => (
                        <option key={v} value={v}>
                          {s.description(v)}
                        </option>
                      ))}
                    </datalist>
                  </label>
                  {m.kind === 'position' && !m.code && (
                    <div className="quick-chips">
                      {(Object.keys(s.catalog).length
                        ? Object.keys(s.catalog)
                        : s.stocks.map((row) => row.stockId)
                      )
                        .slice(0, 5)
                        .map((t) => (
                          <button type="button" key={t} onClick={() => setCode(t)}>
                            {t}
                          </button>
                        ))}
                    </div>
                  )}
                  {m.kind === 'position' && !known && (
                    <label className="check-label">
                      <input
                        type="checkbox"
                        checked={create}
                        onChange={(e) => setCreate(e.target.checked)}
                      />
                      Cadastrar este código antes de adicionar
                    </label>
                  )}
                  {(m.kind === 'register' || (create && !known)) && (
                    <label>
                      Descrição do ativo
                      <input name="description" required maxLength={160} placeholder="Nome da empresa" />
                    </label>
                  )}
                  {m.kind === 'register' && (
                    <p className="hint">
                      O cadastro de um código existente pode substituir sua descrição. A posição é
                      vinculada na carteira.
                    </p>
                  )}
                  {m.kind === 'position' && (
                    <>
                      <label>
                        Quantidade total
                        <input
                          key={existing?.stockId ?? 'new'}
                          type="number"
                          inputMode="numeric"
                          name="quantity"
                          required
                          min="1"
                          max="2147483647"
                          defaultValue={existing?.quantity}
                          placeholder="Ex. 100"
                        />
                      </label>
                      <p className="hint">
                        {existing
                          ? 'A nova quantidade substitui as ' + qty(existing.quantity) + ' ações atuais.'
                          : 'Se o código já estiver vinculado, a quantidade informada substituirá a anterior.'}
                      </p>
                    </>
                  )}
                </>
              )}
            </fieldset>
            {error && (
              <div className="error" role="alert">
                <TriangleAlert size={17} />
                <span>{error}</span>
              </div>
            )}
            <div className="form-actions">
              <button className="button" type="button" disabled={busy} onClick={close}>
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className={
                  'button ' + (m.kind === 'delete' || m.kind === 'reset' ? 'danger' : 'primary')
                }
              >
                {busy ? (
                  <LoaderCircle size={16} className="spin" />
                ) : m.kind === 'position' && !existing ? (
                  <Plus size={17} />
                ) : (
                  <Check size={16} />
                )}
                {busy ? 'Salvando…' : label}
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>
  )
}
