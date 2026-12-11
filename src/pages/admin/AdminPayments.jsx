import { useEffect, useState } from 'react'
import { ArrowDownUp, ChevronDown, ChevronLeft, ChevronRight, Clock, CreditCard, Eye, Receipt, Search, X } from 'lucide-react'
import AdminLayout from './AdminLayout'
import { supabase } from '../../lib/supabaseClient'
import { formatMNT } from '../../lib/format'

const PER_PAGE = 10
const STATES = {
  paid: { label: 'Төлөгдсөн', cls: 'bg-green-100 text-green-800' },
  pending: { label: 'Хүлээгдэж буй', cls: 'bg-amber-100 text-amber-800' },
  expired: { label: 'Хугацаа дууссан', cls: 'bg-stone-200 text-stone-600' },
  cancelled: { label: 'Цуцлагдсан', cls: 'bg-red-100 text-red-700' },
}
const COLUMNS = [
  ['order_no', 'Захиалга'],
  ['recipient_name', 'Захиалагч'],
  ['created_at', 'Үүсгэсэн'],
  ['total', 'Дүн'],
  ['state', 'Төлбөрийн төлөв'],
]

const pad = (n) => String(n).padStart(2, '0')
const day = (v) => {
  const d = new Date(v)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const time = (v) => {
  const d = new Date(v)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const dateTime = (v) => `${day(v)} ${time(v)}`
const paidTime = (o) => (!o.paid_at ? '—' : day(o.paid_at) === day(o.created_at) ? time(o.paid_at) : dateTime(o.paid_at))

function stateOf(o) {
  if (o.paid_at) return 'paid'
  if (o.status !== 'pending') return 'cancelled'
  return new Date(o.expires_at) < new Date() ? 'expired' : 'pending'
}

function Badge({ state }) {
  return (
    <span className={'inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ' + STATES[state].cls}>
      ● {STATES[state].label}
    </span>
  )
}

function Stat({ icon, label, value }) {
  const Icon = icon
  return (
    <div className="flex items-center gap-4 py-5">
      <Icon size={24} strokeWidth={1.75} className="text-brand" />
      <div>
        <p className="text-xs text-stone-500">{label}</p>
        <p className="font-serif text-3xl font-semibold">{value}</p>
      </div>
    </div>
  )
}

function DateInput({ label, value, onChange }) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      <input
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 block rounded-2xl border border-stone-300 bg-white px-4 py-3 text-sm font-normal outline-none focus:border-brand"
      />
    </label>
  )
}

function OrderDialog({ order, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const info = [
    ['Захиалагч', order.recipient_name],
    ['Утас', order.recipient_phone],
    ['Үүсгэсэн', dateTime(order.created_at)],
    ['Төлөгдсөн', order.paid_at ? dateTime(order.paid_at) : '—'],
    ['Барааны дүн', formatMNT(order.subtotal)],
    ['Хүргэлт', formatMNT(order.delivery_fee)],
    ['Нийт', formatMNT(order.total)],
  ]

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl font-semibold">{order.order_no}</h2>
            <div className="mt-2"><Badge state={order.state} /></div>
          </div>
          <button type="button" onClick={onClose} aria-label="Хаах" className="rounded-full p-2 hover:bg-stone-100">
            <X size={18} />
          </button>
        </div>
        <dl className="mt-5 divide-y divide-stone-100 text-sm">
          {info.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 py-2.5">
              <dt className="text-stone-500">{label}</dt>
              <dd className="text-right font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-5 text-xs font-semibold tracking-widest text-stone-500">БАРАА</p>
        {(order.order_items ?? []).map((i, n) => (
          <div key={n} className="mt-2 flex justify-between gap-3 text-sm">
            <span>{i.name_snapshot} × {i.qty}</span>
            <span>{formatMNT(i.unit_price_snapshot * i.qty)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function AdminPayments() {
  const [orders, setOrders] = useState(null)
  const [error, setError] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('all')
  const [sort, setSort] = useState({ key: 'created_at', dir: -1 })
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(null)

  useEffect(() => {
    let alive = true
    supabase
      .from('orders')
      .select('*, order_items ( name_snapshot, qty, unit_price_snapshot )')
      .order('created_at', { ascending: false })
      .then(({ data, error: err }) => {
        if (!alive) return
        if (err) return setError(err.message)
        setOrders(data.map((o) => ({ ...o, state: stateOf(o) })))
      })
    return () => {
      alive = false
    }
  }, [])

  // Огнооны шүүлт дээд талын дүнд ч үйлчилнэ
  const inRange = (orders ?? []).filter((o) => (!from || day(o.created_at) >= from) && (!to || day(o.created_at) <= to))
  const paid = inRange.filter((o) => o.state === 'paid')
  const sum = (list) => list.reduce((s, o) => s + o.total, 0)

  const needle = q.trim().toLowerCase()
  const list = inRange
    .filter(
      (o) =>
        (filter === 'all' || o.state === filter) &&
        (!needle || [o.order_no, o.recipient_name, o.recipient_phone].some((v) => v?.toLowerCase().includes(needle)))
    )
    .sort((a, b) => {
      const x = a[sort.key]
      const y = b[sort.key]
      return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y))) * sort.dir
    })
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE))
  const current = Math.min(page, pages)
  const rows = list.slice((current - 1) * PER_PAGE, current * PER_PAGE)

  const change = (setter) => (value) => {
    setter(value)
    setPage(1)
  }
  const toggleSort = (key) => setSort((s) => ({ key, dir: s.key === key ? -s.dir : 1 }))
  const arrow = 'rounded-full p-2 hover:bg-stone-100 disabled:opacity-30'

  return (
    <AdminLayout>
      <div className="mx-auto max-w-7xl">
        <p className="text-xs font-semibold tracking-[0.2em] text-stone-500">ЗАХИАЛГЫН БҮРТГЭЛ</p>
        <h1 className="mt-1 font-serif text-5xl font-semibold">Төлбөр</h1>

        <div className="mt-6 grid border-y border-stone-200 md:grid-cols-3">
          <Stat icon={CreditCard} label="Төлөгдсөн дүн" value={formatMNT(sum(paid))} />
          <Stat icon={Clock} label="Хүлээгдэж буй дүн" value={formatMNT(sum(inRange.filter((o) => o.state === 'pending')))} />
          <Stat icon={Receipt} label="Төлөгдсөн захиалга" value={paid.length} />
        </div>

        <div className="mt-6 flex flex-wrap gap-4">
          <DateInput label="Эхлэх огноо" value={from} onChange={change(setFrom)} />
          <DateInput label="Дуусах огноо" value={to} onChange={change(setTo)} />
        </div>

        {error && (
          <p className="mt-5 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">Өгөгдөл уншиж чадсангүй: {error}</p>
        )}

        <div className="mt-6 rounded-3xl bg-white shadow-sm">
          <div className="flex flex-wrap gap-3 p-5">
            <label className="flex min-w-60 flex-1 items-center gap-3 rounded-full border border-stone-300 px-5 py-3">
              <Search size={18} className="text-stone-500" />
              <input
                value={q}
                onChange={(e) => change(setQ)(e.target.value)}
                placeholder="Дугаар, нэр, утсаар хайх…"
                className="w-full bg-transparent text-sm outline-none"
              />
            </label>
            <div className="relative">
              <select
                value={filter}
                onChange={(e) => change(setFilter)(e.target.value)}
                aria-label="Төлбөрийн төлөв"
                className="h-full min-w-52 appearance-none rounded-full border border-stone-300 bg-white py-3 pl-5 pr-12 text-sm outline-none focus:border-brand"
              >
                <option value="all">Бүх төлбөр</option>
                {Object.entries(STATES).map(([key, s]) => (
                  <option key={key} value={key}>{s.label}</option>
                ))}
              </select>
              <ChevronDown size={18} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-stone-500" />
            </div>
          </div>

          <div className="overflow-x-auto border-t border-stone-100">
            <table className="w-full min-w-220 text-left text-sm">
              <thead>
                <tr className="text-xs text-stone-500">
                  {COLUMNS.map(([key, label]) => (
                    <th key={key} className="px-5 py-3 font-semibold">
                      <button type="button" onClick={() => toggleSort(key)} className="inline-flex items-center gap-1.5">
                        {label}
                        <ArrowDownUp size={13} className={sort.key === key ? 'text-brand' : 'text-stone-400'} />
                      </button>
                    </th>
                  ))}
                  <th className="px-5 py-3 font-semibold">Төлөгдсөн цаг</th>
                  <th className="px-5 py-3 font-semibold">Мэдээлэл</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((o) => (
                  <tr key={o.id} className="border-t border-stone-100 hover:bg-stone-50">
                    <td className="px-5 py-4 font-semibold">{o.order_no}</td>
                    <td className="px-5 py-4">
                      {o.recipient_name}
                      <p className="text-xs text-stone-500">{o.recipient_phone}</p>
                    </td>
                    <td className="px-5 py-4">{dateTime(o.created_at)}</td>
                    <td className="px-5 py-4 font-semibold">{formatMNT(o.total)}</td>
                    <td className="px-5 py-4"><Badge state={o.state} /></td>
                    <td className="px-5 py-4">{paidTime(o)}</td>
                    <td className="px-5 py-4">
                      <button type="button" onClick={() => setSelected(o)} aria-label="Мэдээлэл харах" className={arrow}>
                        <Eye size={18} />
                      </button>
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-stone-500">
                      {!orders && !error ? 'Уншиж байна…' : 'Төлбөр олдсонгүй.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-stone-100 px-5 py-4 text-sm text-stone-500">
            <span>{list.length} захиалга · {current}/{pages} хуудас</span>
            <div className="flex gap-2">
              <button type="button" aria-label="Өмнөх" disabled={current <= 1} onClick={() => setPage(current - 1)} className={arrow}>
                <ChevronLeft size={18} />
              </button>
              <button type="button" aria-label="Дараах" disabled={current >= pages} onClick={() => setPage(current + 1)} className={arrow}>
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {selected && <OrderDialog order={selected} onClose={() => setSelected(null)} />}
    </AdminLayout>
  )
}