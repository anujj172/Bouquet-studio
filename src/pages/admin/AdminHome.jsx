import { useEffect, useState } from 'react'
import { AlertTriangle, ShoppingBag, TrendingUp, UserPlus } from 'lucide-react'
import AdminLayout from './AdminLayout'
import { supabase } from '../../lib/supabaseClient'
import { formatMNT } from '../../lib/format'

/* ---------- Цаг (Монгол улс UTC+8) ---------- */
const DAY = 24 * 60 * 60 * 1000
const OFFSET = 8 * 60 * 60 * 1000
const WEEK = ['НЯМ', 'ДАВАА', 'МЯГМАР', 'ЛХАГВА', 'ПҮРЭВ', 'БААСАН', 'БЯМБА']

function startOfToday() {
  const t = Date.now() + OFFSET
  return new Date(Math.floor(t / DAY) * DAY - OFFSET)
}
const ubKey = (iso) => new Date(new Date(iso).getTime() + OFFSET).toISOString().slice(0, 10)

function makeDateLabel() {
  const now = new Date(Date.now() + OFFSET)
  return `${now.getUTCFullYear()} ОНЫ ${now.getUTCMonth() + 1}-Р САРЫН ${now.getUTCDate()}, ${WEEK[now.getUTCDay()]}`
}

/* ---------- Захиалгын төлөв (Захиалга хуудастай ижил нэршил) ---------- */
const STATUS = {
  pending: { label: 'Хүлээгдэж буй', color: '#d99a06' },
  paid: { label: 'Шинэ', color: '#d99a06' },
  preparing: { label: 'Бэлтгэж буй', color: '#1f7ac8' },
  ready_for_pickup: { label: 'Авахад бэлэн', color: '#9b59b6' },
  out_for_delivery: { label: 'Хүргэлтэнд гарсан', color: '#6d4bc2' },
  delivered: { label: 'Хүргэгдсэн', color: '#0e5d3c' },
  picked: { label: 'Авсан', color: '#3f8f6b' },
  cancelled: { label: 'Цуцлагдсан', color: '#d32f2f' },
}

// Өгөгдлийн сангийн төлөв + хэлбэрээс харуулах төлөвийг гаргана
function statusKey(o) {
  if (o.status === 'completed') return o.fulfillment === 'delivery' ? 'delivered' : 'picked'
  if (o.status === 'expired') return 'cancelled'
  if (o.status === 'ready') return 'ready_for_pickup'
  if (o.status === 'delivering') return 'out_for_delivery'
  return o.status
}
const statusInfo = (key) => STATUS[key] ?? { label: key ?? '—', color: '#7b8086' }
const LOW_STOCK_DEFAULT = 5

/* ---------- График ---------- */
function niceScale(maxVal) {
  if (maxVal <= 0) return { max: 100000, step: 25000 }
  const rough = maxVal / 4
  const mag = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= rough)
  return { max: step * 4, step }
}

function smoothPath(pts) {
  if (pts.length < 2) return ''
  const clamp = (v, a, b) => Math.min(Math.max(v, Math.min(a, b)), Math.max(a, b))
  let d = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2] ?? p2
    const c1x = p1[0] + (p2[0] - p0[0]) / 6
    const c2x = p2[0] - (p3[0] - p1[0]) / 6
    // y-ийг хоёр цэгийн завсарт хязгаарлаж, тэгээс доош орохоос сэргийлнэ
    const c1y = clamp(p1[1] + (p2[1] - p0[1]) / 6, p1[1], p2[1])
    const c2y = clamp(p2[1] - (p3[1] - p1[1]) / 6, p1[1], p2[1])
    d += ` C${c1x},${c1y} ${c2x},${c2y} ${p2[0]},${p2[1]}`
  }
  return d
}

function AreaChart({ data }) {
  const W = 900
  const H = 300
  const L = 56
  const R = 16
  const T = 16
  const B = 36
  const { max, step } = niceScale(Math.max(0, ...data.map((d) => d.value)))
  const x = (i) => (data.length === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (data.length - 1))
  const y = (v) => T + (H - T - B) * (1 - v / max)
  const pts = data.map((d, i) => [x(i), y(d.value)])
  const line = smoothPath(pts)
  const area = pts.length > 1 ? `${line} L${x(data.length - 1)},${y(0)} L${x(0)},${y(0)} Z` : ''
  const ticks = [0, 1, 2, 3, 4].map((k) => k * step)
  const every = Math.max(1, Math.ceil(data.length / 14))

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full text-brand" role="img" aria-label="Өдрийн орлого">
      <defs>
        <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e7e2dd" strokeWidth="1" />
          <text x={L - 10} y={y(v) + 4} textAnchor="end" fontSize="12" fill="#78716c">
            {v === 0 ? '0' : `${v / 1000}k`}
          </text>
        </g>
      ))}
      {area && <path d={area} fill="url(#revFill)" />}
      {line && <path d={line} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />}
      {data.length === 1 && <circle cx={pts[0][0]} cy={pts[0][1]} r="4" fill="currentColor" />}
      {data.map((d, i) =>
        i % every === 0 ? (
          <text key={d.key} x={x(i)} y={H - 10} textAnchor="middle" fontSize="12" fill="#78716c">
            {d.label}
          </text>
        ) : null
      )}
    </svg>
  )
}

function Donut({ parts }) {
  const total = parts.reduce((s, p) => s + p.value, 0)
  const r = 70
  const c = 2 * Math.PI * r
  let acc = 0
  return (
    <svg viewBox="0 0 200 200" className="mx-auto h-60 w-60" role="img" aria-label="Төлвийн хуваарилалт">
      {total === 0 ? (
        <circle cx="100" cy="100" r={r} fill="none" stroke="#e7e2dd" strokeWidth="36" />
      ) : (
        parts.map((p) => {
          const dash = (p.value / total) * c
          // Хэсгийн голд хувийг бичнэ (5%-аас бага бол зай хүрэхгүй тул легендээс харна)
          const angle = ((acc + dash / 2) / c) * 2 * Math.PI - Math.PI / 2
          const pct = Math.round((p.value / total) * 100)
          const el = (
            <g key={p.key}>
              <circle
                cx="100"
                cy="100"
                r={r}
                fill="none"
                stroke={p.color}
                strokeWidth="36"
                strokeDasharray={`${dash} ${c - dash}`}
                strokeDashoffset={-acc}
                transform="rotate(-90 100 100)"
              />
              {pct >= 5 && (
                <text
                  x={100 + r * Math.cos(angle)}
                  y={100 + r * Math.sin(angle)}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="13"
                  fontWeight="700"
                  fill="#ffffff"
                >
                  {pct}%
                </text>
              )}
            </g>
          )
          acc += dash
          return el
        })
      )}
      {total > 0 && (
        <>
          <text x="100" y="98" textAnchor="middle" fontSize="28" fontWeight="700" className="fill-ink">
            {total}
          </text>
          <text x="100" y="118" textAnchor="middle" fontSize="11" fill="#78716c">
            захиалга
          </text>
        </>
      )}
    </svg>
  )
}

/* ---------- Жижиг хэсгүүд ---------- */
function Kpi({ icon, tint, label, value }) {
  return (
    <div className="rounded-3xl bg-white p-6 shadow-sm">
      <span className={'flex h-12 w-12 items-center justify-center rounded-full ' + tint}>{icon}</span>
      <p className="mt-5 text-sm text-stone-500">{label}</p>
      <p className="mt-1 text-3xl font-bold tracking-tight">{value}</p>
    </div>
  )
}

function StatusChip({ status }) {
  const s = statusInfo(status)
  return (
    <span
      className="inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold"
      style={{ background: s.color + '22', color: s.color }}
    >
      <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
      {s.label}
    </span>
  )
}

const card = 'rounded-3xl bg-white p-6 shadow-sm'

/* ---------- Хуудас ---------- */
export default function AdminHome() {
  const [days, setDays] = useState(14)
  const [state, setState] = useState(null) // { days, ...өгөгдөл } | { days, error }
  const [dateLabel] = useState(makeDateLabel)

  useEffect(() => {
    let alive = true
    async function load() {
      const today = startOfToday()
      const since = new Date(today.getTime() - (days - 1) * DAY).toISOString()

      const [paid, created, users, flowers, items, latest, shop] = await Promise.all([
        supabase.from('orders').select('id, total, paid_at').not('paid_at', 'is', null).gte('paid_at', since),
        supabase.from('orders').select('id, status, fulfillment, created_at').gte('created_at', since),
        supabase.from('profiles').select('id', { count: 'exact', head: true }).gte('created_at', since),
        supabase.from('flowers').select('*'),
        supabase.from('order_items').select('qty, composition, orders!inner(paid_at)').gte('orders.paid_at', since),
        supabase
          .from('orders')
          .select('id, order_no, recipient_name, fulfillment, total, status, created_at')
          .order('created_at', { ascending: false })
          .limit(5),
        supabase.from('store_sales').select('total, sold_at').is('voided_at', null).gte('sold_at', since),
      ])
      if (!alive) return

      const err = [paid, created, users, flowers, items, latest, shop].find((r) => r.error)?.error
      if (err) {
        setState({ days, error: err.message })
        return
      }

      const todayIso = today.toISOString()
      // Онлайн төлөгдсөн захиалга + дэлгүүрийн борлуулалтыг нэг жагсаалтад нийлүүлнэ
      const paidRows = [
        ...(paid.data ?? []),
        ...(shop.data ?? []).map((x) => ({ total: x.total, paid_at: x.sold_at })),
      ]

      // Өдрийн орлого
      const byDay = new Map()
      for (let i = days - 1; i >= 0; i--) {
        const key = ubKey(new Date(today.getTime() - i * DAY).toISOString())
        byDay.set(key, 0)
      }
      for (const o of paidRows) {
        const k = ubKey(o.paid_at)
        if (byDay.has(k)) byDay.set(k, byDay.get(k) + (Number(o.total) || 0))
      }
      const revenueSeries = [...byDay].map(([key, value]) => ({
        key,
        value,
        label: `${Number(key.slice(5, 7))}/${Number(key.slice(8, 10))}`,
      }))

      // Төлвийн хуваарилалт
      const counts = {}
      for (const o of created.data ?? []) {
        const k = statusKey(o)
        counts[k] = (counts[k] ?? 0) + 1
      }
      const statusParts = Object.entries(counts)
        .map(([k, n]) => ({ key: k, label: statusInfo(k).label, color: statusInfo(k).color, value: n }))
        .sort((a, b) => b.value - a.value)

      // Шилдэг 5 цэцэг (төлөгдсөн захиалгын найрлагаас)
      const names = Object.fromEntries((flowers.data ?? []).map((f) => [f.id, f.name]))
      const sold = {}
      for (const it of items.data ?? []) {
        for (const f of it.composition?.flowers ?? []) {
          if (!f.flower_id) continue
          sold[f.flower_id] = (sold[f.flower_id] ?? 0) + (Number(f.qty) || 0) * (Number(it.qty) || 1)
        }
      }
      const top = Object.entries(sold)
        .map(([id, qty]) => ({ id, name: names[id] ?? 'Цэцэг', qty }))
        .sort((a, b) => b.qty - a.qty)
        .slice(0, 5)

      // Нөөц дуусах дөхсөн цэцэг
      const low = (flowers.data ?? [])
        .filter((f) => f.is_active !== false)
        .map((f) => ({
          id: f.id,
          name: f.name,
          avail: (Number(f.stock_qty) || 0) - (Number(f.reserved_qty) || 0),
          limit: Number(f.low_stock_threshold ?? f.low_stock_qty ?? LOW_STOCK_DEFAULT),
        }))
        .filter((f) => f.avail <= f.limit)
        .sort((a, b) => a.avail - b.avail)

      setState({
        days,
        todayRevenue: paidRows
          .filter((o) => o.paid_at >= todayIso)
          .reduce((s, o) => s + (Number(o.total) || 0), 0),
        todayOrders: (created.data ?? []).filter(
          (o) => o.created_at >= todayIso && !['cancelled', 'expired'].includes(o.status)
        ).length,
        newUsers: users.count ?? 0,
        lowCount: low.length,
        low,
        revenueSeries,
        statusParts,
        top,
        latest: latest.data ?? [],
      })
    }
    load()
    return () => {
      alive = false
    }
  }, [days])

  const loading = !state || state.days !== days
  const d = !loading && !state.error ? state : null
  const topMax = Math.max(1, ...(d?.top ?? []).map((t) => t.qty))

  return (
    <AdminLayout>
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-stone-500">{dateLabel}</p>
            <h1 className="mt-1 font-serif text-5xl font-semibold">Самбар</h1>
          </div>
          <div className="flex rounded-full bg-white p-1.5 shadow-sm">
            {[7, 14, 30].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setDays(n)}
                className={
                  'rounded-full px-5 py-2.5 text-sm font-semibold transition ' +
                  (days === n ? 'bg-ink text-white' : 'text-stone-600 hover:text-ink')
                }
              >
                {n} хоног
              </button>
            ))}
          </div>
        </div>

        {state?.error && (
          <p className="mt-6 rounded-2xl bg-red-50 px-5 py-3 text-sm text-red-700">
            Өгөгдөл уншиж чадсангүй: {state.error}
          </p>
        )}

        <div className={'transition-opacity ' + (loading ? 'opacity-50' : '')}>
          {/* KPI */}
          <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi
              icon={<TrendingUp size={20} strokeWidth={1.75} />}
              tint="bg-blush/60 text-brand"
              label="Өнөөдрийн орлого"
              value={d ? formatMNT(d.todayRevenue) : '—'}
            />
            <Kpi
              icon={<ShoppingBag size={20} strokeWidth={1.75} />}
              tint="bg-green-100 text-green-800"
              label="Өнөөдрийн захиалга"
              value={d ? d.todayOrders : '—'}
            />
            <Kpi
              icon={<UserPlus size={20} strokeWidth={1.75} />}
              tint="bg-stone-100 text-stone-700"
              label="Шинэ хэрэглэгч"
              value={d ? d.newUsers : '—'}
            />
            <Kpi
              icon={<AlertTriangle size={20} strokeWidth={1.75} />}
              tint="bg-red-100 text-red-700"
              label="Нөөц дуусах дөхсөн"
              value={d ? d.lowCount : '—'}
            />
          </div>

          {/* Орлого + төлөв */}
          <div className="mt-6 grid gap-6 xl:grid-cols-[1.7fr_1fr]">
            <div className={card}>
              <h2 className="font-serif text-2xl font-semibold">Өдрийн орлого</h2>
              <div className="mt-4">
                <AreaChart data={d?.revenueSeries ?? []} />
              </div>
            </div>

            <div className={card}>
              <h2 className="font-serif text-2xl font-semibold">Төлвийн хуваарилалт</h2>
              <div className="mt-4">
                <Donut parts={d?.statusParts ?? []} />
              </div>
              {d && d.statusParts.length === 0 && (
                <p className="mt-2 text-center text-sm text-stone-500">Энэ хугацаанд захиалга алга.</p>
              )}
              <ul className="mt-4 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                {(d?.statusParts ?? []).map((p) => (
                  <li key={p.key} className="flex items-center justify-between gap-2">
                    <span
                      className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold"
                      style={{ background: p.color + '22', color: p.color }}
                    >
                      <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
                      {p.label}
                    </span>
                    <b className="text-stone-600">{p.value}</b>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Шилдэг цэцэг + сүүлийн захиалга */}
          <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_1.7fr]">
            <div className={card}>
              <h2 className="font-serif text-2xl font-semibold">Шилдэг 5 цэцэг</h2>
              {d && d.top.length === 0 ? (
                <p className="mt-6 text-sm text-stone-500">Энэ хугацаанд төлөгдсөн захиалга алга.</p>
              ) : (
                <ul className="mt-6 space-y-4">
                  {(d?.top ?? []).map((t) => (
                    <li key={t.id} className="grid grid-cols-[110px_1fr_auto] items-center gap-3 text-sm">
                      <span className="truncate text-right text-stone-700">{t.name}</span>
                      <span className="h-5 rounded-full bg-stone-100">
                        <span
                          className="block h-5 rounded-full bg-green-800/80"
                          style={{ width: `${Math.max(6, (t.qty / topMax) * 100)}%` }}
                        />
                      </span>
                      <b className="w-10 text-right">{t.qty}</b>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className={card}>
              <h2 className="font-serif text-2xl font-semibold">Сүүлийн захиалга</h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-140 text-left text-sm">
                  <thead>
                    <tr className="text-xs tracking-widest text-stone-500">
                      <th className="pb-3 font-semibold">ДУГААР</th>
                      <th className="pb-3 font-semibold">ЗАХИАЛАГЧ</th>
                      <th className="pb-3 font-semibold">ХЭЛБЭР</th>
                      <th className="pb-3 font-semibold">ДҮН</th>
                      <th className="pb-3 font-semibold">ТӨЛӨВ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(d?.latest ?? []).map((o) => (
                      <tr key={o.id} className="border-t border-stone-100">
                        <td className="py-3.5 font-semibold">{o.order_no}</td>
                        <td className="py-3.5">{o.recipient_name}</td>
                        <td className="py-3.5 text-stone-600">
                          {o.fulfillment === 'delivery' ? 'Хүргэлт' : 'Очиж авах'}
                        </td>
                        <td className="py-3.5">{formatMNT(o.total)}</td>
                        <td className="py-3.5">
                          <StatusChip status={statusKey(o)} />
                        </td>
                      </tr>
                    ))}
                    {d && d.latest.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-stone-500">
                          Захиалга алга.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Нөөцийн сануулга */}
          {d && d.low.length > 0 && (
            <div className="mt-6 flex items-center gap-3 rounded-3xl border border-red-200 bg-red-50 px-6 py-4 text-sm">
              <AlertTriangle size={20} strokeWidth={1.75} className="shrink-0 text-red-600" />
              <p>
                <b>Нөөц дуусах дөхсөн: </b>
                {d.low.map((f) => `${f.name} (${f.avail})`).join(', ')}
              </p>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  )
}