import { LogOut } from 'lucide-react'
import { Access, logout } from './Login'
import { useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ChartCandlestick,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Database,
  Eye,
  EyeOff,
  Landmark,
  LayoutGrid,
  LoaderCircle,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Settings,
  TriangleAlert,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import { usePortfolio, type Page, type Portfolio } from './store'
import { Logo } from './Visuals'
import { initials } from './model'
import { Holdings, Catalog } from './Portfolio'
import { Help, Management } from './Manage'
import { Dialogs } from './Dialogs'
import './style.css'

const links = {
  geral: ['Visão geral', LayoutGrid],
  carteira: ['Minha carteira', Wallet],
  ativos: ['Ativos', ChartCandlestick],
  contas: ['Contas', Landmark],
  usuarios: ['Usuários', Users],
  configuracoes: ['Configurações', Settings],
  ajuda: ['Central de ajuda', CircleHelp],
} as const

function Navigation({ store: s }: { store: Portfolio }) {
  const item = (page: Page) => {
    const [label, Icon] = links[page]
    return (
      <button key={page} onClick={() => s.go(page)} aria-current={page === s.page ? 'page' : undefined}>
        <Icon size={20} strokeWidth={1.85} />
        {label}
      </button>
    )
  }
  return (
    <>
      {s.mobile && (
        <button className="scrim" onClick={() => s.setMobile(false)} aria-label="Fechar navegação" />
      )}
      <aside className={s.mobile ? 'open' : ''}>
        <div className="brand">
          <button onClick={() => s.go('geral')}>
            <Logo />
          </button>
          <button
            className="icon-btn mobile"
            aria-label="Fechar menu"
            onClick={() => s.setMobile(false)}
          >
            <X size={21} />
          </button>
        </div>
        <nav aria-label="Navegação principal">
          <h4>Principal</h4>
          {item('geral')}
          {item('carteira')}
          {item('ativos')}
          <h4>Gerenciamento</h4>
          {item('contas')}
        </nav>
        <nav className="side-foot" aria-label="Preferências">
          <button onClick={logout}>
            <LogOut size={19} />
            Sair da conta
          </button>
          {item('ajuda')}
        </nav>
      </aside>
    </>
  )
}

function UserPicker({ store: s }: { store: Portfolio }) {
  return (
    <div className="picker">
      <button
        className="user-picker"
        aria-label="Minha conta"
        aria-expanded={s.menu === 'user'}
        onClick={() => s.setMenu(s.menu === 'user' ? null : 'user')}
      >
        <i className="avatar">{s.user ? initials(s.user.username) : <Users size={18} />}</i>
        <span>{s.user?.username ?? 'Usuários'}</span>
        <ChevronDown size={16} />
      </button>
      {s.menu === 'user' && (
        <div className="popover">
          <h4>Minha conta</h4>
          {s.users.data.map((u) => (
            <button key={u.userId} onClick={() => s.chooseUser(u.userId)}>
              <i className="avatar">{initials(u.username)}</i>
              <span>
                <b>{u.username}</b>
                <small>{u.email}</small>
              </span>
              {u.userId === s.user.userId && <Check size={16} />}
            </button>
          ))}
          <button className="popup-link" onClick={logout}>
            <Users size={16} />
            Sair da conta
          </button>
        </div>
      )}
    </div>
  )
}

function AccountPicker({ store: s }: { store: Portfolio }) {
  return (
    <div className="picker account-picker">
      <button
        className="button"
        onClick={() => s.setMenu(s.menu === 'account' ? null : 'account')}
        aria-expanded={s.menu === 'account'}
      >
        <Landmark size={17} />
        <span>{s.account?.description ?? 'Selecionar conta'}</span>
        <ChevronDown size={15} />
      </button>
      {s.menu === 'account' && (
        <div className="popover">
          <h4>Selecionar conta</h4>
          {s.accounts.data.map((a) => (
            <button key={a.accountId} onClick={() => s.chooseAccount(a.accountId)}>
              <Landmark size={17} />
              <span>{a.description}</span>
              {a.accountId === s.account.accountId && <Check size={16} />}
            </button>
          ))}
          <button
            className="popup-link"
            onClick={() => {
              s.setMenu(null)
              s.open({ kind: 'account' })
            }}
          >
            <Plus size={17} />
            Nova conta
          </button>
        </div>
      )}
    </div>
  )
}

function Topbar({ store: s }: { store: Portfolio }) {
  return (
    <header>
      <button className="icon-btn mobile" aria-label="Abrir menu" onClick={() => s.setMobile(true)}>
        <Menu size={22} />
      </button>
      <button className="small-brand" aria-label="EasyInvest" onClick={() => s.go('geral')}>
        <Logo />
      </button>
      <button
        className="global-search"
        aria-label="Buscar ativos, contas ou usuários"
        onClick={() => s.open({ kind: 'search' })}
      >
        <Search size={19} />
        <span>Buscar ativos, contas...</span>
        <kbd>Ctrl K</kbd>
      </button>
      <div className="top-end">
        <button
          className={
            'connection ' +
            (s.isDemo ? 'demo' : s.users.error || s.positions.error || s.accounts.error ? 'failed' : '')
          }
          title="Atualizar dados"
          onClick={s.reload}
        >
          <i />
          {s.isDemo ? (
            <>
              <span className="badge-long">Demonstração</span>
              <span className="badge-short">Demo</span>
            </>
          ) : s.users.error || s.positions.error || s.accounts.error ? (
            'Falha na API'
          ) : (
            'API Spring Boot'
          )}
        </button>
        <div className="divider" />
        <UserPicker store={s} />
      </div>
    </header>
  )
}

function Heading({ store: s }: { store: Portfolio }) {
  const isWallet = ['geral', 'carteira'].includes(s.page)
  const busy = s.users.pending || s.accounts.pending || s.positions.pending
  const refresh = s.page === 'usuarios' ? s.users : s.page === 'contas' ? s.accounts : s.positions
  const time = refresh.time?.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  return (
    <div className="page-heading">
      <div>
        <h1>{links[s.page][0]}</h1>
        {!['ajuda', 'configuracoes'].includes(s.page) && (
          <button className="refresh" onClick={s.reload} disabled={busy} title="Atualizar dados">
            <RefreshCw className={busy ? 'spin' : ''} size={13} />
            {busy ? 'Atualizando…' : time ? 'Atualizado às ' + time : 'Atualizar dados'}
          </button>
        )}
      </div>
      <div className="actions heading-actions">
        {isWallet && s.account && (
          <>
            {s.page === 'carteira' && (
              <button
                className="icon-btn"
                aria-label={s.hidden ? 'Mostrar valores' : 'Ocultar valores'}
                onClick={s.togglePrivacy}
              >
                {s.hidden ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            )}
            <AccountPicker store={s} />
            <button
              className="button primary"
              disabled={s.positions.pending}
              onClick={() => s.open({ kind: 'position' })}
            >
              <Plus size={18} />
              Adicionar ativo
            </button>
          </>
        )}
        {s.page === 'ativos' && (
          <>
            {s.account && (
              <button className="button" onClick={() => s.open({ kind: 'position' })}>
                <Plus size={17} />
                Adicionar à conta
              </button>
            )}
            <button className="button primary" onClick={() => s.open({ kind: 'register' })}>
              <Plus size={17} />
              Cadastrar ativo
            </button>
          </>
        )}
        {s.page === 'contas' && s.user && (
          <button className="button primary" onClick={() => s.open({ kind: 'account' })}>
            <Plus size={17} />
            Nova conta
          </button>
        )}
        {s.page === 'usuarios' && (
          <button className="button primary" onClick={() => s.open({ kind: 'user' })}>
            <Plus size={17} />
            Novo usuário
          </button>
        )}
      </div>
    </div>
  )
}

function Body({ store: s }: { store: Portfolio }) {
  if (s.page === 'ajuda') return <Help store={s} />
  const error =
    s.users.error ||
    (s.page !== 'usuarios' && s.accounts.error) ||
    (['geral', 'carteira'].includes(s.page) && s.positions.error)
  if (error)
    return (
      <section className="card blank">
        <div className="medallion">
          <TriangleAlert />
        </div>
        <h2>Não foi possível carregar os dados</h2>
        <p>{error}</p>
        <div className="actions">
          <button className="button primary" onClick={s.reload}>
            Tentar novamente
          </button>
        </div>
      </section>
    )
  if (s.page === 'ativos') return <Catalog store={s} />
  if (
    (s.users.pending && !s.user) ||
    (s.page !== 'usuarios' && s.accounts.pending && !s.account) ||
    (['geral', 'carteira'].includes(s.page) && s.positions.pending && !s.stocks.length)
  )
    return (
      <div role="status" className="card blank">
        <LoaderCircle className="spin" />
        <p>Carregando dados…</p>
      </div>
    )
  if (
    !s.user ||
    (!s.account && s.page !== 'usuarios') ||
    (!s.stocks.length && ['geral', 'carteira'].includes(s.page))
  ) {
    const kind = !s.user ? 'user' : !s.account ? 'account' : 'position'
    return (
      <section className="card blank">
        <div className="medallion">{!s.user ? <Users /> : !s.account ? <Landmark /> : <Wallet />}</div>
        <h2>
          {!s.user
            ? 'Cadastre o primeiro usuário'
            : !s.account
              ? 'Crie sua primeira conta'
              : 'Sua carteira está vazia'}
        </h2>
        <p>
          {!s.user
            ? 'Comece pelo titular da conta de investimentos.'
            : !s.account
              ? 'Cadastre uma conta para acompanhar os investimentos de ' + s.user.username + '.'
              : 'Adicione um ativo à conta para visualizar seu patrimônio e a distribuição dos investimentos.'}
        </p>
        <button className="button primary" onClick={() => s.open({ kind })}>
          <Plus size={17} />
          {!s.user ? 'Cadastrar usuário' : !s.account ? 'Criar conta' : 'Adicionar primeiro ativo'}
        </button>
      </section>
    )
  }
  if (['usuarios', 'contas'].includes(s.page)) return <Management store={s} />
  return <Holdings store={s} />
}

function App() {
  const s = usePortfolio()
  useEffect(() => {
    document.title = 'EasyInvest | ' + links[s.page][0]
  }, [s.page])
  useEffect(() => {
    function outside(e: PointerEvent) {
      if (!(e.target as HTMLElement)?.closest('.picker')) s.setMenu(null)
    }
    function keys(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        s.setMenu(null)
        s.setMobile(false)
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (!s.modal) {
          s.setMenu(null)
          s.setMobile(false)
          s.open({ kind: 'search' })
        }
      }
    }
    window.addEventListener('pointerdown', outside)
    window.addEventListener('keydown', keys)
    return () => {
      window.removeEventListener('pointerdown', outside)
      window.removeEventListener('keydown', keys)
    }
  }, [s.modal])
  return (
    <>
      <Navigation store={s} />
      <div className="workspace">
        <Topbar store={s} />
        <main>
          <Heading store={s} />
          <Body store={s} key={[s.page, s.user?.userId, s.account?.accountId].join('|')} />
          {s.isDemo && ['geral', 'carteira', 'ativos'].includes(s.page) && (
            <div className="footnote">
              <Database size={13} /> Dados fictícios para demonstração
            </div>
          )}
        </main>
      </div>
      {s.modal && <Dialogs key={s.modal.kind} store={s} modal={s.modal} />}
      {s.toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={19} />
          {s.toast}
          <button aria-label="Dispensar aviso" onClick={() => s.notify('')}>
            <X size={16} />
          </button>
        </div>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(
  <Access>
    <App />
  </Access>,
)
