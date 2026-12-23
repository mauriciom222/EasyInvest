import { Projection } from './ProjectionPanel'
import { project } from './forecast'
import { useState } from 'react'
import {
  ArrowDownUp,
  ArrowRight,
  ArrowUpDown,
  ChevronRight,
  Download,
  Search,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react'
import { Balance, Donut, Mark, Rate, Spark } from './Visuals'
import { dayRate, exportHoldings, money, normalize, percent, qty, summary } from './model'
import type { Portfolio } from './store'
import type { Stock } from './api'

type SortKey = 'stockId' | 'quantity' | 'precoAtual' | 'total' | 'day'

export function StockLabel({ code, store }: { code: string; store: Portfolio }) {
  return (
    <span className="stock-id">
      <Mark code={code} />
      <span>
        <b>{code}</b>
        <small>{store.description(code)}</small>
      </span>
    </span>
  )
}

export function Positions({ store: s, overview = false }: { store: Portfolio; overview?: boolean }) {
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<{ key: SortKey; asc: boolean }>({ key: 'total', asc: false })
  const sorted = s.stocks
    .filter((row) =>
      normalize(row.stockId + ' ' + s.description(row.stockId)).includes(normalize(search)),
    )
    .sort((a, b) => {
      const value = (v: Stock) => (sort.key === 'day' ? (dayRate(v) ?? 0) : v[sort.key])
      const diff =
        sort.key === 'stockId' ? a.stockId.localeCompare(b.stockId) : Number(value(a)) - Number(value(b))
      return diff * (sort.asc ? 1 : -1)
    })
  const total = summary(s.stocks).total
  function heading(key: SortKey, label: string) {
    return (
      <button
        onClick={() => setSort({ key, asc: key === sort.key ? !sort.asc : key === 'stockId' })}
        title={'Ordenar por ' + label}
      >
        {label}
        {sort.key === key && sort.asc ? <ArrowDownUp size={13} /> : <ArrowUpDown size={13} />}
      </button>
    )
  }
  return (
    <section className="card table-panel">
      <div className="table-title spread">
        <h2>
          Meus ativos <span className="count">{s.stocks.length}</span>
        </h2>
        {overview ? (
          <button className="link" onClick={() => s.go('carteira')}>
            Ver carteira <ArrowRight size={16} />
          </button>
        ) : (
          <div className="filters">
            <label className="field-search">
              <Search size={16} />
              <input
                type="search"
                placeholder="Filtrar ativos"
                aria-label="Filtrar ativos"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <button
              className="button slim"
              onClick={() => exportHoldings(s.stocks, s.cost)}
              disabled={s.hidden}
              title={s.hidden ? 'Mostre os valores antes de exportar' : 'Exportar toda a carteira'}
            >
              <Download size={16} />
              Exportar CSV
            </button>
          </div>
        )}
      </div>
      <div className="table-scroller">
        <table className="positions">
          <thead>
            <tr>
              <th>{heading('stockId', 'Ativo')}</th>
              <th className="extra qty">{heading('quantity', 'Quantidade')}</th>
              <th className="extra price">{heading('precoAtual', 'Preço atual')}</th>
              <th title="Fechamento estimado por ação">Fech. est.</th>
              <th className="day">{heading('day', 'Var. dia')}</th>
              <th>{heading('total', 'Valor total')}</th>
              <th className="extra last">{s.isDemo && overview ? 'Últimos 7 dias' : 'Participação'}</th>
              <th aria-label="Detalhes"></th>
            </tr>
          </thead>
          <tbody>
            {(overview ? sorted.slice(0, 6) : sorted).map((row) => (
              <tr key={row.stockId} onClick={() => s.open({ kind: 'detail', stock: row })}>
                <td>
                  <button className="table-asset" aria-label={'Ver detalhes de ' + row.stockId}>
                    <StockLabel code={row.stockId} store={s} />
                  </button>
                </td>
                <td className="extra qty">{s.hidden ? '•••' : qty(row.quantity)}</td>
                <td className="extra price">{money(row.precoAtual, s.hidden)}</td>
                <td className="forecast-price">
                  {project(row) ? money(project(row)!.price, s.hidden) : '—'}
                </td>
                <td className="day">
                  <Rate value={dayRate(row)} hide={s.hidden} />
                </td>
                <td className="total">{money(row.total, s.hidden)}</td>
                <td className="extra last">
                  {s.hidden ? (
                    '•••'
                  ) : s.isDemo && overview ? (
                    <Spark stock={row} />
                  ) : (
                    percent(total ? (100 * row.total) / total : null)
                  )}
                </td>
                <td>
                  <ChevronRight size={17} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!sorted.length && (
        <div className="no-result">
          <span>Nenhum ativo encontrado.</span>
          <button className="link" onClick={() => setSearch('')}>
            <X size={15} />
            Limpar filtro
          </button>
        </div>
      )}
    </section>
  )
}

export function Holdings({ store: s }: { store: Portfolio }) {
  const data = summary(s.stocks)
  if (s.page === 'geral')
    return (
      <>
        <div className="dash-grid">
          <Balance stocks={s.stocks} demo={s.isDemo} hidden={s.hidden} onHide={s.togglePrivacy} />
          <Donut stocks={s.stocks} hidden={s.hidden} />
        </div>
        <Projection store={s} />
        <Positions store={s} overview />
      </>
    )
  return (
    <>
      <div className="portfolio-summary">
        <section className="card">
          <Wallet />
          <span>Patrimônio total</span>
          <b>{money(data.total, s.hidden)}</b>
        </section>
        <section className="card">
          <TrendingUp />
          <span>Variação do dia</span>
          <b>
            {!s.hidden && data.delta > 0 ? '+' : ''}
            {money(data.delta, s.hidden)} <Rate value={data.rate} hide={s.hidden} />
          </b>
        </section>
        <section className="card">
          <ArrowUpDown />
          <span>Fechamento anterior</span>
          <b>{money(data.previous, s.hidden)}</b>
        </section>
      </div>
      <Projection store={s} />
      <Positions store={s} />
    </>
  )
}

export function Catalog({ store: s }: { store: Portfolio }) {
  const [search, setSearch] = useState('')
  const codes = Array.from(new Set([...s.stocks.map((x) => x.stockId), ...Object.keys(s.catalog)]))
    .sort()
    .filter((code) => normalize(code + ' ' + s.description(code)).includes(normalize(search)))
  return (
    <section className="card collection">
      <div className="spread">
        <h2>
          Ativos conhecidos <span className="count">{codes.length}</span>
        </h2>
        <label className="field-search">
          <Search size={16} />
          <input
            type="search"
            aria-label="Buscar código ou nome"
            placeholder="Código ou nome"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>
      {!s.isDemo && (
        <p className="hint">
          A API não lista o catálogo completo. Aqui aparecem os códigos da conta atual e os cadastrados
          nesta sessão. Você também pode adicionar um código já cadastrado diretamente na carteira.
        </p>
      )}
      {codes.map((code) => {
        const held = s.stocks.find((row) => row.stockId === code)
        return (
          <div className="item" key={code}>
            <StockLabel code={code} store={s} />
            <div className="actions">
              {held && (
                <button
                  className="link secondary"
                  onClick={() => s.open({ kind: 'detail', stock: held })}
                >
                  Detalhes
                </button>
              )}
              {s.account && (
                <button className="button slim" onClick={() => s.open({ kind: 'position', code })}>
                  {held ? 'Ajustar quantidade' : 'Adicionar à conta'}
                </button>
              )}
            </div>
          </div>
        )
      })}
      {!codes.length && (
        <p className="no-result">
          {search ? 'Nenhum resultado para essa busca.' : 'Nenhum código disponível nesta sessão.'}
        </p>
      )}
    </section>
  )
}
