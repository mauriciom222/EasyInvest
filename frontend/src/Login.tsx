import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import { Logo } from './Visuals'

async function post(action: string, body: object) {
  return fetch('/auth/' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}
export async function logout() {
  try {
    if (!(await post('logout', {})).ok) throw Error()
    location.reload()
  } catch {
    alert('Não foi possível confirmar a saída. Verifique o servidor e tente novamente.')
  }
}

export function Access({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [register, setRegister] = useState(false)
  const [visible, show] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [login, setLogin] = useState('')
  const local = location.protocol === 'file:'
  useEffect(() => {
    if (local) return
    let live = true
    async function refresh() {
      try {
        const r = await fetch('/auth/me', { cache: 'no-store' })
        if (!live) return
        if (r.status === 401) {
          setReady(false)
          return
        }
        if (!r.ok || !(await r.json()).userId) throw Error()
        if (live) setReady(true)
      } catch {
        if (live) {
          setReady(false)
          setError('Serviço indisponível. Confira os contêineres do Docker.')
        }
      }
    }
    function expire() {
      setReady(false)
      setInfo('Sessão encerrada. Entre novamente.')
    }
    refresh()
    const timer = setInterval(refresh, 60000)
    window.addEventListener('expired', expire)
    return () => {
      live = false
      clearInterval(timer)
      window.removeEventListener('expired', expire)
    }
  }, [local])
  if (ready) return <>{children}</>
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const body = Object.fromEntries(new FormData(form))
    setBusy(true)
    setError('')
    setInfo('')
    try {
      const r = await post(register ? 'register' : 'login', body)
      if (r.ok) {
        form.reset()
        show(false)
        if (register) {
          setLogin(String(body.email))
          setRegister(false)
          setInfo('Cadastro concluído. Entre com sua senha.')
        } else setReady(true)
      } else
        setError(
          (
            {
              400: 'Confira os campos e o tamanho da senha.',
              401: 'Usuário ou senha inválidos.',
              409: 'Nome ou e-mail em uso. Confira os dados.',
              429: 'Muitas tentativas. Aguarde um minuto.',
            } as Record<number, string>
          )[r.status] || 'Verifique se o banco e o servidor Java já iniciaram.',
        )
    } catch {
      setError('Não foi possível acessar o servidor.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="access">
      <section className="intro">
        <Logo />
        <div>
          <p>MINHA CARTEIRA</p>
          <h1>
            Seus investimentos,
            <br />
            em um só lugar.
          </h1>
        </div>
        <svg viewBox="0 0 600 220" aria-hidden="true">
          <defs>
            <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#d2c2ff" stopOpacity=".55" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            fill="url(#area)"
            d="M0 168 56 135 85 144 122 102 165 115 220 72 270 99 299 88 335 113 388 58 432 69 480 34 515 50 560 15V220H0Z"
          />
          <path
            fill="none"
            stroke="white"
            strokeWidth="3"
            d="M0 168 56 135 85 144 122 102 165 115 220 72 270 99 299 88 335 113 388 58 432 69 480 34 515 50 560 15"
          />
          <circle cx="560" cy="15" r="7" fill="#77ffd6" />
        </svg>
      </section>
      <section className="accessbox">
        <h1>{register ? 'Crie seu cadastro' : 'Acesse sua conta'}</h1>
        {local ? (
          <p>
            Inicie o projeto com Docker e abra <a href="http://localhost:3000">localhost:3000</a> para
            entrar.
          </p>
        ) : (
          <>
            <p className="hint">
              {register
                ? 'Use dados fictícios neste ambiente local.'
                : 'Entre para acompanhar sua carteira.'}
            </p>
            <form key={String(register)} onSubmit={submit}>
              {register ? (
                <>
                  <label>
                    Nome de usuário
                    <input
                      name="username"
                      required
                      maxLength={80}
                      pattern="[^@]+"
                      autoComplete="username"
                    />
                  </label>
                  <label>
                    E-mail
                    <input name="email" required type="email" autoComplete="email" />
                  </label>
                </>
              ) : (
                <label>
                  E-mail ou usuário
                  <input
                    value={login}
                    onChange={(e) => setLogin(e.target.value)}
                    name="login"
                    required
                    autoComplete="username"
                  />
                </label>
              )}
              <div className="pwd">
                <label>
                  Senha
                  <input
                    type={visible ? 'text' : 'password'}
                    name="password"
                    required
                    autoComplete={register ? 'new-password' : 'current-password'}
                    minLength={register ? 10 : 1}
                    maxLength={register ? 72 : 255}
                  />
                </label>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
                  onClick={() => show(!visible)}
                >
                  {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {register && <small>Use pelo menos 10 caracteres e no máximo 72 bytes.</small>}
              {info && (
                <p role="status" className="up">
                  {info}
                </p>
              )}
              {error && (
                <p role="alert" className="error">
                  {error}
                </p>
              )}
              <button className="button primary" disabled={busy}>
                {busy ? 'Aguarde…' : register ? 'Criar cadastro' : 'Entrar'}
                <ArrowRight size={17} />
              </button>
            </form>
            <button
              className="link"
              disabled={busy}
              onClick={() => {
                setRegister(!register)
                setError('')
                setInfo('')
                show(false)
              }}
            >
              {register ? 'Voltar ao login' : 'Criar uma conta'}
            </button>
          </>
        )}
      </section>
    </div>
  )
}
