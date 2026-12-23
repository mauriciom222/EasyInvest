import { useState } from 'react'
import {
  Check,
  ChevronRight,
  Cloud,
  Database,
  Landmark,
  Pencil,
  RefreshCw,
  Trash2,
  TriangleAlert,
} from 'lucide-react'
import type { Portfolio } from './store'
import { createApi } from './api'
import { initials, message } from './model'

export function Management({ store: s }: { store: Portfolio }) {
  const userPage = s.page === 'usuarios'
  return (
    <section className="card collection">
      <div className="spread">
        <h2>
          {userPage ? 'Usuários cadastrados' : 'Contas de ' + s.user?.username}
          <span className="count">{userPage ? s.users.data.length : s.accounts.data.length}</span>
        </h2>
      </div>
      {userPage
        ? s.users.data.map((u) => (
            <div className="item" key={u.userId}>
              <button className="profile-line" onClick={() => s.open({ kind: 'profile', user: u })}>
                <i className="avatar">{initials(u.username)}</i>
                <div>
                  <b>{u.username}</b>
                  <small>{u.email}</small>
                </div>
              </button>
              <div className="actions">
                {u.userId === s.user?.userId ? (
                  <span className="current">
                    <Check size={14} />
                    Selecionado
                  </span>
                ) : (
                  <button className="link" onClick={() => s.chooseUser(u.userId)}>
                    Selecionar
                  </button>
                )}
                <button
                  className="icon-btn"
                  aria-label={'Editar ' + u.username}
                  title="Editar usuário"
                  onClick={() => s.open({ kind: 'user', user: u })}
                >
                  <Pencil size={17} />
                </button>
                <button
                  className="icon-btn red"
                  aria-label={'Excluir ' + u.username}
                  title="Excluir usuário"
                  onClick={() => s.open({ kind: 'delete', user: u })}
                >
                  <Trash2 size={17} />
                </button>
              </div>
            </div>
          ))
        : s.accounts.data.map((a) => (
            <button className="item" key={a.accountId} onClick={() => s.chooseAccount(a.accountId)}>
              <span className="profile-line">
                <i className="avatar">
                  <Landmark size={20} />
                </i>
                <span>
                  <b>{a.description}</b>
                  <small>{s.isDemo ? s.user.username : a.accountId}</small>
                </span>
              </span>
              <span className="actions">
                {a.accountId === s.account?.accountId && (
                  <span className="current">
                    <Check size={14} />
                    Conta atual
                  </span>
                )}
                <ChevronRight size={18} />
              </span>
            </button>
          ))}
    </section>
  )
}

export function Help({ store: s }: { store: Portfolio }) {
  return (
    <section className="card collection faq">
      <div className="spread">
        <h2>Primeiros passos</h2>
      </div>
      <p>
        Crie uma conta em Contas e abra a carteira. Cadastre o código em Ativos ou vincule um código já
        existente em Adicionar ativo. O ajuste de quantidade substitui a posição anterior.
      </p>
      <p>
        O painel usa a cotação atual e o fechamento anterior. Clique sobre um ativo para consultar os
        detalhes. Em Minha carteira, exporte as posições em CSV.
      </p>
      <p>
        Use o menu do perfil para sair. A sessão local expira em uma hora. Use apenas dados de teste.
      </p>
      <button className="link" onClick={() => s.go('contas')}>
        Abrir minhas contas
      </button>
    </section>
  )
}
