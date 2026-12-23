import { useId, useLayoutEffect, useRef, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, ChevronDown, Eye, EyeOff, Minus } from 'lucide-react'
import type { Stock } from './api'
import {
  allocations,
  calcRate,
  dayRate,
  exampleSeries,
  money,
  percent,
  periods,
  summary,
  type Period,
} from './model'

export function Logo() {
  return (
    <div className="logo" aria-label="EasyInvest">
      <svg aria-hidden="true" viewBox="0 0 38 36" width="36" height="36" fill="currentColor">
        <path d="M.8 29.8 6.1 16a2 2 0 0 1 1.9-1.3h5.6L7.3 31H1.6a.9.9 0 0 1-.8-1.2Z" />
        <path d="m10.4 31 8.1-21.4a2.1 2.1 0 0 1 2-1.4H26L17.4 31Z" />
        <path d="M20.6 31 31.2 3.4A2.1 2.1 0 0 1 33 2h4.1c.7 0 1.1.6.8 1.3L27.8 29.6a2.1 2.1 0 0 1-2 1.4Z" />
      </svg>
      <span>EasyInvest</span>
    </div>
  )
}

export function Mark({ code }: { code: string }) {
  const symbols: Record<string, React.ReactNode> = {
    PETR: (
      <>
        <rect width="40" height="40" fill="#00955e" />
        <rect width="40" height="11" fill="#ffce15" />
        <rect y="11" width="40" height="3" fill="#fff" />
        <text
          x="19"
          y="29.5"
          fontStyle="italic"
          fontWeight="900"
          fill="white"
          fontSize="19"
          letterSpacing="-1.4"
        >
          BR
        </text>
      </>
    ),
    VALE: (
      <>
        <rect width="40" height="40" fill="#037f7c" />
        <path d="M5 12h9l6.6 9 7-9H35L22 29c-1 1.4-2.2 1.4-3.4 0Z" fill="#fff" />
        <path d="M15.6 10h10.5l-5.5 7.3z" fill="#ffce35" />
      </>
    ),
    ITUB: (
      <>
        <rect width="40" height="40" fill="#ff7400" />
        <rect x="5" y="5" width="30" height="30" rx="6" fill="#13339b" />
        <text x="19.5" y="26" fontWeight="850" fill="#ffdd00" fontSize="15" letterSpacing="-1.1">
          Itaú
        </text>
      </>
    ),
    WEGE: (
      <>
        <rect width="40" height="40" fill="#0875bf" />
        <path d="M6 11h28v18H6zm2 0v18m24 0V11" fill="none" stroke="white" strokeWidth="1.5" />
        <text x="19.6" y="24.2" fontWeight="900" fontSize="11.7" letterSpacing="-.9" fill="white">
          WEG
        </text>
      </>
    ),
    BBAS: (
      <>
        <rect width="40" height="40" fill="#ffe514" />
        <path
          d="m7 15 13-8 13 8-10 6-4-2.6 5.6-3.4-4.6-2.7-8.6 5.3zm26 10-13 8-13-8 10-6 4 2.6-5.6 3.4 4.6 2.7 8.6-5.3zM7 24v-5l7-4.4 4.2 2.6zm26-8v5l-7 4.4-4.2-2.6z"
          fill="#1737b4"
        />
      </>
    ),
    B3SA: (
      <>
        <rect width="40" height="40" fill="#062d83" />
        <text x="20" y="26" fontSize="17" fontWeight="800" fill="#fff">
          B³
        </text>
        <path d="M14 9H8v22h6m12 0h6V9h-6" stroke="white" fill="none" strokeWidth="1.5" />
      </>
    ),
  }
  return (
    <svg
      aria-hidden="true"
      className="mark"
      viewBox="0 0 40 40"
      textAnchor="middle"
      width="36"
      height="36"
    >
      {symbols[code.slice(0, 4)] ?? (
        <>
          <rect width="40" height="40" fill="#eae6ff" />
          <text x="20" y="25" fontSize="14" fontWeight="750" fill="#6545dc">
            {code.slice(0, 2)}
          </text>
        </>
      )}
    </svg>
  )
}

export function Rate({ value, hide = false }: { value: number | null; hide?: boolean }) {
  const dir = value === null || value === 0 ? 'flat' : value > 0 ? 'up' : 'down'
  const Icon = dir === 'up' ? ArrowUpRight : dir === 'down' ? ArrowDownRight : Minus
  if (value === null) return <span className="muted">—</span>
  if (hide) return <span className="muted">••••</span>
  return (
    <span className={'rate ' + dir}>
      <Icon size={14} strokeWidth={2.3} />
      {value > 0 ? '+' : ''}
      {percent(value)}
    </span>
  )
}

function pathLine(points: number[][]) {
  let path = 'M' + points[0].join(' ')
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i],
      [px, py] = points[i - 1]
    const step = (x - px) * 0.32
    path += ' C' + (px + step) + ' ' + py + ' ' + (x - step) + ' ' + y + ' ' + x + ' ' + y
  }
  return path
}

export function Spark({ stock }: { stock: Stock }) {
  const up = stock.valorizacao >= 0
  const seed = Array.from(stock.stockId).reduce((t, c) => t + c.charCodeAt(0), 0)
  const heights = Array.from(
    { length: 26 },
    (_, i) =>
      17 -
      (10 * i) / 25 +
      Math.sin(seed + i * 0.81) * 3.5 +
      Math.cos(seed * 3 + i * 2.43) * 3 +
      Math.sin(i * 1.44) * 2,
  )
  const points = heights.map((v, i) => [i * 4, up ? v : 24 - v])
  const id = useId()
  const line = pathLine(points)
  return (
    <svg
      className={'spark ' + (up ? 'up' : 'down')}
      width="100"
      height="28"
      viewBox="0 -2 100 28"
      aria-label="Exemplo de tendência em 7 dias"
    >
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".18" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={line + ' L100 26 H0 Z'} fill={'url(#' + id + ')'} />
      <path d={line} fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
    </svg>
  )
}

const days: Record<Period, number> = { '1S': 7, '1M': 30, '3M': 90, '6M': 180, '1A': 365 }
function dateLabel(period: Period, t: number, full = false) {
  const date = new Date()
  date.setDate(date.getDate() - Math.round(days[period] * (1 - t)))
  return date
    .toLocaleDateString(
      'pt-BR',
      full
        ? { day: '2-digit', month: 'short', year: 'numeric' }
        : period === '1A'
          ? { month: 'short', year: '2-digit' }
          : { day: '2-digit', month: 'short' },
    )
    .replace(/ de /g, ' ')
    .replaceAll('.', '')
}
function ticks(min: number, max: number) {
  const delta = Math.max((max - min) / 3.75, 0.01)
  const scale = Math.pow(10, Math.floor(Math.log10(delta)))
  const step = ([1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((k) => k * scale >= delta) ?? 10) * scale
  const bottom = Math.max(0, Math.round((min + max) / (2 * step) - 2) * step)
  return Array.from({ length: 5 }, (_, i) => bottom + (4 - i) * step)
}

function Chart({ series, period, hidden }: { series: number[]; period: Period; hidden: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const id = useId()
  const [size, setSize] = useState({ width: 500, height: 234 })
  const [focus, setFocus] = useState<number | null>(null)
  useLayoutEffect(() => {
    const obs = new ResizeObserver(([entry]) =>
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height }),
    )
    if (ref.current) obs.observe(ref.current)
    return () => obs.disconnect()
  }, [])
  const { width, height } = size
  const levels = ticks(Math.min(...series), Math.max(...series))
  const compact = levels[0] >= 10000
  const formatTick = (v: number) =>
    hidden
      ? '•••'
      : compact
        ? (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' mil'
        : v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
  const x0 = hidden
    ? 30
    : Math.max(...levels.map((v) => formatTick(v).length)) * (width < 365 ? 5.2 : 6.15) + 10
  const x1 = width - 10
  const y0 = 14,
    y1 = height - 34
  const top = Math.max(levels[0], ...series)
  const bottom = Math.min(levels[4], ...series)
  const y = (value: number) => y0 + ((top - value) / (top - bottom || 1)) * (y1 - y0)
  const x = (t: number) => x0 + t * (x1 - x0)
  const steps = width < 365 ? 3 : width < 460 ? 4 : 5
  const points = series.map((v, i) => [x(i / (series.length - 1)), y(v)])
  const line = pathLine(points)
  const index = focus === null ? points.length - 1 : Math.min(focus, points.length - 1)
  const [cx, cy] = points[index]
  return (
    <div
      className="chart-wrap"
      ref={ref}
      tabIndex={0}
      role="img"
      aria-label={
        'Evolução simulada em ' + days[period] + ' dias. Use as setas para consultar cada valor.'
      }
      onKeyDown={(e) => {
        if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
          e.preventDefault()
          setFocus(Math.min(points.length - 1, Math.max(0, index + (e.key === 'ArrowRight' ? 1 : -1))))
        }
        if (e.key === 'Escape') setFocus(null)
      }}
      onPointerMove={(e) => {
        const t = (e.clientX - e.currentTarget.getBoundingClientRect().left - x0) / (x1 - x0)
        setFocus(Math.round(Math.max(0, Math.min(t, 1)) * (points.length - 1)))
      }}
      onPointerLeave={() => setFocus(null)}
      onBlur={() => setFocus(null)}
    >
      <svg width="100%" height="100%" aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#7051ff" stopOpacity=".27" />
            <stop offset="100%" stopColor="#a389ff" stopOpacity=".02" />
          </linearGradient>
        </defs>
        {levels.map((level, i) => (
          <g key={i}>
            <text x={0} y={y(level) + 4}>
              {formatTick(level)}
            </text>
            <line x1={x0} x2={x1} y1={y(level)} y2={y(level)} stroke="#e6e8f1" strokeDasharray="4 4" />
          </g>
        ))}
        {Array.from({ length: steps + 1 }, (_, i) => (
          <text
            key={i}
            x={x(i / steps)}
            y={height - 5}
            textAnchor={i === steps ? 'end' : i === 0 ? 'start' : 'middle'}
          >
            {dateLabel(period, i / steps)}
          </text>
        ))}
        <path d={line + ' L' + x1 + ' ' + y1 + ' H' + x0 + ' Z'} fill={'url(#' + id + ')'} />
        <path
          d={line}
          fill="none"
          stroke="var(--primary)"
          strokeWidth="2.65"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {focus !== null && (
          <line
            x1={cx}
            y1={y0}
            x2={cx}
            y2={y1}
            stroke="var(--primary)"
            strokeOpacity={0.5}
            strokeDasharray="4 3"
          />
        )}
        <circle cx={cx} cy={cy} r={9} fill="#6949fb" opacity=".14" />
        <circle cx={cx} cy={cy} r={5.2} fill="var(--primary)" stroke="white" strokeWidth={2} />
      </svg>
      {focus !== null && (
        <div
          className="tip"
          role="status"
          style={{ left: Math.min(width - 166, Math.max(0, cx - 83)), top: cy > 83 ? cy - 76 : cy + 14 }}
        >
          {dateLabel(period, index / (series.length - 1), true)}
          <strong>{money(series[index], hidden)}</strong>
        </div>
      )}
    </div>
  )
}

export function Balance({
  stocks,
  hidden,
  onHide,
  demo,
}: {
  stocks: Stock[]
  hidden: boolean
  onHide: () => void
  demo: boolean
}) {
  const [period, setPeriod] = useState<Period>('1M')
  const stats = summary(stocks)
  const series = demo ? exampleSeries(stats.total, period) : []
  const delta = demo ? stats.total - series[0] : stats.delta
  const change = demo ? calcRate(delta, series[0]) : stats.rate
  return (
    <section className="card balance">
      <div className="balance-top">
        <div className="balance-name">
          Patrimônio total
          <button
            className="icon-btn"
            onClick={onHide}
            aria-label={hidden ? 'Mostrar valores' : 'Ocultar valores'}
            title={hidden ? 'Mostrar valores' : 'Ocultar valores'}
          >
            {hidden ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>
        {demo && (
          <div className="periods" aria-label="Intervalo do gráfico">
            {periods.map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                aria-pressed={period === p}
                title={days[p] + ' dias'}
              >
                {p}
              </button>
            ))}
          </div>
        )}
      </div>
      <strong className="wealth">{money(stats.total, hidden)}</strong>
      <div className="balance-details">
        <Rate value={change} hide={hidden} />
        <span className={delta < 0 ? 'down' : 'up'}>
          {!hidden && delta > 0 ? '+' : ''}
          {money(delta, hidden)}
        </span>
        <span>{demo ? 'no período' : 'hoje'}</span>
      </div>
      {demo ? (
        <Chart key={period} series={series} period={period} hidden={hidden} />
      ) : (
        <div className="daily">
          <h3>Variação do dia</h3>
          {stocks.slice(0, 5).map((s) => {
            const rate = dayRate(s)
            const max = Math.max(...stocks.map((v) => Math.abs(dayRate(v) ?? 0)), 0.01)
            return (
              <div key={s.stockId}>
                <b>{s.stockId}</b>
                <div className="bar">
                  <i
                    className={s.valorizacao < 0 ? 'down' : 'up'}
                    style={{ width: (hidden ? 0 : (Math.abs(rate ?? 0) / max) * 100) + '%' }}
                  />
                </div>
                <Rate value={rate} hide={hidden} />
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

const palette = ['#6849f5', '#4198fb', '#19c7a0', '#ffb547', '#fb7b88', '#ae96fb']
export function Donut({ stocks, hidden }: { stocks: Stock[]; hidden: boolean }) {
  const [sector, setSector] = useState(false)
  const [active, setActive] = useState(-1)
  const slices = allocations(stocks, sector)
  const chosen = slices[active]
  let start = 0
  return (
    <section className="card donut-card">
      <div className="spread">
        <h2>Alocação</h2>
        <label className="dropdown">
          <select
            value={sector ? 'sector' : 'asset'}
            aria-label="Agrupar alocação"
            onChange={(e) => {
              setSector(e.target.value === 'sector')
              setActive(-1)
            }}
          >
            <option value="asset">Por ativo</option>
            <option value="sector">Por setor</option>
          </select>
          <ChevronDown size={14} />
        </label>
      </div>
      <div className="donut-holder">
        <div className="donut">
          <svg viewBox="0 0 200 200" aria-hidden="true" onPointerLeave={() => setActive(-1)}>
            {slices.map(({ label, share }, i) => {
              const length = share * 100
              const offset = start
              start += length
              const gap = slices.length > 1 ? Math.min(0.58, length * 0.25) : 0
              return (
                <circle
                  cx={100}
                  cy={100}
                  r={81}
                  fill="none"
                  stroke={palette[i]}
                  strokeWidth={i === active ? 34 : 29}
                  key={label}
                  pathLength={100}
                  strokeDasharray={length - gap + ' ' + (100 - length + gap)}
                  transform="rotate(-90 100 100)"
                  strokeDashoffset={-offset - gap / 2}
                  opacity={chosen && active !== i ? 0.4 : 1}
                  onPointerEnter={() => setActive(i)}
                  onClick={() => setActive(i)}
                />
              )
            })}
          </svg>
          <div className={'center-label' + (chosen ? ' chosen' : '')}>
            <strong>{chosen ? (hidden ? '•••' : percent(chosen.share * 100)) : stocks.length}</strong>
            <span>{chosen ? chosen.label : stocks.length === 1 ? 'Ativo' : 'Ativos'}</span>
          </div>
        </div>
      </div>
      <div className="legend" onMouseLeave={() => setActive(-1)}>
        {slices.map((slice, i) => (
          <button
            key={slice.label}
            title={slice.label + ' · ' + money(slice.value, hidden)}
            onMouseEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(-1)}
            onClick={() => setActive(i === active ? -1 : i)}
          >
            <i style={{ background: palette[i] }} />
            <span>{slice.label}</span>
            <b>{hidden ? '•••' : percent(slice.share * 100)}</b>
          </button>
        ))}
      </div>
    </section>
  )
}
