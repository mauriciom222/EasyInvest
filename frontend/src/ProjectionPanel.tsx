import { ChartNoAxesCombined } from 'lucide-react'
import { money, percent } from './model'
import { project, aggregate, parseCost } from './forecast'
import type { Portfolio } from './store'
import type { Stock } from './api'

function Result({ value, hidden }: { value: number | null; hidden: boolean }) {
  if (hidden) return <>••••</>
  if (value === null) return <>—</>
  return (
    <span className={value > 0 ? 'up' : value < 0 ? 'down' : ''}>
      {value > 0 ? '+' : ''}
      {money(value)}
    </span>
  )
}
export function Projection({ store: s }: { store: Portfolio }) {
  const a = aggregate(s.stocks, s.cost)
  return (
    <section className="card estimate">
      <div className="estimate-grid">
        <div>
          <span>
            <ChartNoAxesCombined size={17} />
            Fechamento estimado
          </span>
          <strong>{a.total === null ? '—' : money(a.total, s.hidden)}</strong>
        </div>
        <div>
          <span>Variação sobre a cotação atual</span>
          <strong>
            <Result value={a.delta} hidden={s.hidden} />
          </strong>
        </div>
        <div>
          <span>Lucro ou prejuízo bruto estimado</span>
          <strong>
            <Result value={a.profit} hidden={s.hidden} />
          </strong>
        </div>
      </div>
      {a.missing > 0 ? (
        <p>
          Há cotações incompletas ou inconsistentes. Atualize os dados para calcular a carteira inteira.
        </p>
      ) : (
        a.incomplete > 0 && (
          <p>
            Para ver o resultado total, abra cada ativo e informe o preço médio de compra. Pendentes:{' '}
            {a.incomplete}.
          </p>
        )
      )}
      <details>
        <summary>Como funciona a simulação?</summary>
        <p>
          O cenário usa 50% da última cotação, 25% da máxima e 25% da mínima do pregão informado. É uma
          hipótese sem validação histórica. Os dados podem estar defasados. A variação compara a
          estimativa com o preço atual. O resultado bruto compara a estimativa com seu custo médio e
          exclui taxas, impostos e proventos.
        </p>
      </details>
    </section>
  )
}
export function ProjectionDetail({ store: s, stock }: { store: Portfolio; stock: Stock }) {
  const v = s.cost(stock.stockId)
  const row = project(stock, v)
  return (
    <section className="estimate detail-estimate">
      <h3>Simulação de fechamento</h3>
      {!row ? (
        <p>Faixa de preços inválida ou incompleta. Atualize as cotações.</p>
      ) : (
        <>
          <div className="estimate-grid">
            <div>
              Preço estimado<strong>{money(row.price, s.hidden)}</strong>
            </div>
            <div>
              Valor da posição<strong>{money(row.total, s.hidden)}</strong>
            </div>
            <div>
              Variação sobre o atual
              <strong>
                <Result value={row.delta} hidden={s.hidden} />
              </strong>
            </div>
          </div>
          {!s.hidden && (
            <>
              <label>
                Preço médio de compra por ação (R$)
                <input
                  inputMode="decimal"
                  maxLength={12}
                  placeholder="Ex. 35,50"
                  value={v}
                  onChange={(e) => s.setCost(stock.stockId, e.target.value)}
                />
              </label>
              {v && !parseCost(v) && (
                <small role="alert">
                  Informe um valor positivo com até duas casas decimais, sem separador de milhar.
                </small>
              )}
              <div className="spread">
                Resultado bruto estimado{' '}
                <b>
                  <Result value={row.profit} hidden={false} />{' '}
                  {row.rate !== null && ' (' + percent(row.rate) + ')'}
                </b>
              </div>
              <small>Preço médio salvo nesta aba por conta e ativo. Revise após cada compra.</small>
            </>
          )}
          <p>
            Simulação sem garantia. Média ponderada da cotação (50%), máxima (25%) e mínima (25%). Sem
            taxas, impostos ou proventos.
          </p>
        </>
      )}
    </section>
  )
}
