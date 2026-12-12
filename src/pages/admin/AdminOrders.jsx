import { useEffect, useMemo, useState } from 'react'
import { ArrowDownUp, ChevronDown, ChevronLeft, ChevronRight, Search, Store, Truck, X } from 'lucide-react'
import AdminLayout from './AdminLayout'
import { supabase } from '../../lib/supabaseClient'
import { formatMNT } from '../../lib/format'

const OFFSET = 8 * 60 * 60 * 1000
const WEEK = ['Ням', 'Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба']
const PAGE_SIZE = 10

// Төлвийн нэр, өнгө. Хуучин нэрүүд (ready, delivering, delivered) зөвхөн нийцлийн үүднээс үлдсэн.
const STATUS = {
  pending: { label: 'Хүлээгдэж буй', color: '#d99a06' },
  paid: { label: 'Шинэ', color: '#d99a06' },
  preparing: { label: 'Бэлтгэж буй', color: '#1f7ac8' },
  ready_for_pickup: { label: 'Авахад бэлэн', color: '#9b59b6' },
  out_for_delivery: { label: 'Хүргэлтэнд гарсан', color: '#6d4bc2' },
  completed: { label: 'Дууссан', color: '#0e5d3c' },
  cancelled: { label: 'Цуцлагдсан', color: '#d32f2f' },
  expired: { label: 'Цуцлагдсан', color: '#7b8086' },
  ready: { label: 'Авахад бэлэн', color: '#9b59b6' },
  delivering: { label: 'Хүргэлтэнд гарсан', color: '#6d4bc2' },
  delivered: { label: 'Хүргэгдсэн', color: '#0e5d3c' },
}

// Дууссан захиалгыг хэлбэрээс нь хамааруулж «Хүргэгдсэн» / «Авсан» гэж харуулна
function statusInfo(status, fulfillment) {
  if (status === 'completed') {
    return { label: fulfillment === 'delivery' ? 'Хүргэгдсэн' : 'Авсан', color: STATUS.completed.color }
  }
  return STATUS[status] ?? { label: status ?? '—', color: '#7b8086' }
}

// Шүүлтүүр: нэг сонголт нэг буюу хэд хэдэн төлвийг агуулна
const FILTERS = [
  { key: 'new', label: 'Шинэ', test: (o) => o.status === 'paid' },
  { key: 'preparing', label: 'Бэлтгэж буй', test: (o) => o.status === 'preparing' },
  { key: 'ready', label: 'Бэлэн', test: (o) => ['ready_for_pickup', 'out_for_delivery', 'ready', 'delivering'].includes(o.status) },
  { key: 'delivered', label: 'Хүргэгдсэн', test: (o) => o.status === 'completed' && o.fulfillment === 'delivery' },
  { key: 'picked', label: 'Авсан', test: (o) => o.status === 'completed' && o.fulfillment !== 'delivery' },
  { key: 'cancelled', label: 'Цуцлагдсан', test: (o) => ['cancelled', 'expired'].includes(o.status) },
]

// Төлбөр хүлээж буй захиалгыг жагсаалтад харуулахгүй (15 минутад өөрөө хугацаа дуусна). Харуулах бол true болгоно.
const SHOW_PENDING = false

// Админ гараар солих боломжтой төлвүүд: хэлбэрээс хамаарч «бэлэн» шат нь өөр
function changeable(fulfillment) {
  return ['paid', 'preparing', fulfillment === 'delivery' ? 'out_for_delivery' : 'ready_for_pickup', 'completed']
}

// Төлвөөр эрэмбэлэх дараалал
const STATUS_ORDER = [
  'pending',
  'paid',
  'preparing',
  'ready_for_pickup',
  'ready',
  'out_for_delivery',
  'delivering',
  'completed',
  'delivered',
  'cancelled',
  'expired',
]
const statusRank = (s) => {
  const i = STATUS_ORDER.indexOf(s)
  return i < 0 ? 99 : i
}

function fmtDate(iso) {
  if (!iso) return '—'
  const d = new Date(new Date(iso).getTime() + OFFSET)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} (${WEEK[d.getUTCDay()]}) ${p(
    d.getUTCHours()
  )}:${p(d.getUTCMinutes())}`
}

function StatusChip({ status, fulfillment }) {
  const s = statusInfo(status, fulfillment)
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

function FulfillIcon({ type }) {
  return type === 'delivery' ? (
    <span className="inline-flex items-center gap-2 text-stone-600">
      <Truck size={16} strokeWidth={1.75} /> Хүргэлт
    </span>
  ) : (
    <span className="inline-flex items-center gap-2 text-stone-600">
      <Store size={16} strokeWidth={1.75} /> Очиж авах
    </span>
  )
}

function Th({ k, sort, onSort, children, right }) {
  return (
    <th className={'px-4 py-3 font-semibold ' + (right ? 'text-right' : '')}>
      <button type="button" onClick={() => onSort(k)} className="inline-flex items-center gap-1.5 hover:text-ink">
        {children}
        <ArrowDownUp size={13} className={sort.key === k ? 'text-brand' : 'text-stone-400'} />
      </button>
    </th>
  )
}

function InfoRow({ label, value }) {
  if (!value) return null
  return (
    <div className="flex justify-between gap-4 border-b border-stone-100 py-2.5 text-sm">
      <span className="text-stone-500">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  )
}

/* ---------- Дэлгэрэнгүй самбар ---------- */
function Detail({ order, onClose, onChanged }) {
  const [items, setItems] = useState(null)
  const [status, setStatus] = useState(order.status)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    supabase
      .from('order_items')
      .select('id, name_snapshot, qty, unit_price_snapshot, item_type')
      .eq('order_id', order.id)
      .then(({ data }) => {
        if (alive) setItems(data ?? [])
      })
    return () => {
      alive = false
    }
  }, [order.id])

  const allowed = changeable(order.fulfillment)
  const options = allowed.includes(order.status) ? allowed : [order.status, ...allowed]
  const locked = ['pending', 'cancelled', 'expired'].includes(order.status)

  async function save() {
    setSaving(true)
    setError('')
    const { error: e } = await supabase.rpc('admin_set_order_status', { p_order: order.id, p_status: status })
    setSaving(false)
    if (e) {
      setError(e.message)
      return
    }
    onChanged(order.id, status)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-60 flex justify-end">
      <button type="button" aria-label="Хаах" className="absolute inset-0 bg-black/40" onClick={onClose} />
      <aside className="relative flex h-full w-full max-w-md flex-col bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-stone-100 p-6">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-stone-500">ЗАХИАЛГА</p>
            <h2 className="mt-1 text-xl font-bold">{order.order_no}</h2>
            <div className="mt-2">
              <StatusChip status={order.status} fulfillment={order.fulfillment} />
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-2 hover:bg-stone-100" aria-label="Хаах">
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          <InfoRow label="Хүлээн авагч" value={order.recipient_name} />
          <InfoRow label="Утас" value={order.recipient_phone} />
          <InfoRow label="Хэлбэр" value={order.fulfillment === 'delivery' ? 'Хүргэлт' : 'Очиж авах'} />
          <InfoRow label="Дүүрэг" value={order.district} />
          <InfoRow label="Хаяг" value={order.address} />
          <InfoRow label="Цаг" value={fmtDate(order.scheduled_at)} />
          <InfoRow label="Тэмдэглэл" value={order.note} />
          <InfoRow label="Картын үг" value={order.card_message} />
          <InfoRow label="Картыг илгээгч" value={order.card_sender} />
          <InfoRow label="Үүсгэсэн" value={fmtDate(order.created_at)} />
          <InfoRow label="Төлсөн" value={order.paid_at ? fmtDate(order.paid_at) : ''} />

          <h3 className="mt-6 text-sm font-semibold">Бараа</h3>
          <ul className="mt-2 space-y-2 text-sm">
            {items === null && <li className="text-stone-500">Уншиж байна…</li>}
            {(items ?? []).map((it) => (
              <li key={it.id} className="flex justify-between gap-3">
                <span>
                  {it.name_snapshot} <span className="text-stone-500">× {it.qty}</span>
                </span>
                <span>{formatMNT(Number(it.unit_price_snapshot) * Number(it.qty))}</span>
              </li>
            ))}
          </ul>

          <div className="mt-4 space-y-1 border-t border-stone-100 pt-3 text-sm">
            <div className="flex justify-between text-stone-600">
              <span>Бараа</span>
              <span>{formatMNT(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-stone-600">
              <span>Хүргэлт</span>
              <span>{formatMNT(order.delivery_fee)}</span>
            </div>
            <div className="flex justify-between text-base font-bold">
              <span>Нийт</span>
              <span>{formatMNT(order.total)}</span>
            </div>
          </div>
        </div>

        <div className="border-t border-stone-100 p-6">
          {locked ? (
            <p className="text-sm text-stone-500">
              {order.status === 'pending'
                ? 'Төлбөр төлөгдсөний дараа төлөв солих боломжтой.'
                : 'Энэ захиалгын төлвийг өөрчлөх боломжгүй.'}
            </p>
          ) : (
            <>
              <label className="text-sm font-semibold" htmlFor="st">
                Төлөв солих
              </label>
              <div className="relative mt-2">
                <select
                  id="st"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full appearance-none rounded-full border border-stone-300 bg-white py-3 pl-4 pr-12 text-sm"
                >
                  {options.map((s) => (
                    <option key={s} value={s}>
                      {statusInfo(s, order.fulfillment).label}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={18}
                  className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-stone-500"
                />
              </div>
              {error && <p className="mt-3 rounded-2xl bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
              <button
                type="button"
                disabled={saving || status === order.status}
                onClick={save}
                className="mt-4 w-full rounded-full bg-brand px-5 py-3 text-sm font-semibold text-white disabled:opacity-40"
              >
                {saving ? 'Хадгалж байна…' : 'Хадгалах'}
              </button>
            </>
          )}
        </div>
      </aside>
    </div>
  )
}

/* ---------- Хуудас ---------- */
export default function AdminOrders() {
  const [orders, setOrders] = useState(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('all')
  const [sort, setSort] = useState({ key: 'created_at', dir: 'desc' })
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(null)

  useEffect(() => {
    let alive = true
    supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500)
      .then(({ data, error: e }) => {
        if (!alive) return
        if (e) setError(e.message)
        else setOrders(data ?? [])
      })
    return () => {
      alive = false
    }
  }, [])

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const test = FILTERS.find((f) => f.key === filter)?.test
    const list = (orders ?? []).filter((o) => {
      if (!SHOW_PENDING && o.status === 'pending') return false
      if (test && !test(o)) return false
      if (!needle) return true
      return [o.order_no, o.recipient_name, o.recipient_phone].some((v) =>
        String(v ?? '').toLowerCase().includes(needle)
      )
    })
    const { key, dir } = sort
    const mul = dir === 'asc' ? 1 : -1
    return list.sort((a, b) => {
      const av = a[key] ?? ''
      const bv = b[key] ?? ''
      if (key === 'total') return (Number(av) - Number(bv)) * mul
      if (key === 'status') return (statusRank(av) - statusRank(bv)) * mul
      return String(av).localeCompare(String(bv)) * mul
    })
  }, [orders, q, filter, sort])

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const cur = Math.min(page, pages)
  const view = rows.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE)

  function toggleSort(key) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }))
  }

  function onChanged(id, status) {
    setOrders((list) => list.map((o) => (o.id === id ? { ...o, status } : o)))
  }

  return (
    <AdminLayout>
      <div className="mx-auto max-w-7xl">
        <p className="text-xs font-semibold tracking-[0.2em] text-stone-500">ФЛОРИСТ · ХҮРГЭЛТ</p>
        <h1 className="mt-1 font-serif text-5xl font-semibold">Захиалга</h1>

        <div className="mt-8 rounded-3xl bg-white shadow-sm">
          <div className="flex flex-wrap gap-3 p-5">
            <label className="flex min-w-60 flex-1 items-center gap-3 rounded-full border border-stone-300 px-5 py-3">
              <Search size={18} className="text-stone-500" />
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value)
                  setPage(1)
                }}
                placeholder="Дугаар, нэр, утсаар хайх…"
                className="w-full bg-transparent text-sm outline-none"
              />
            </label>
            <div className="relative">
              <select
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value)
                  setPage(1)
                }}
                className="h-full appearance-none rounded-full border border-stone-300 bg-white py-3 pl-5 pr-12 text-sm"
              >
                <option value="all">Бүх төлөв</option>
                {FILTERS.map((f) => (
                  <option key={f.key} value={f.key}>
                    {f.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={18}
                className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-stone-500"
              />
            </div>
          </div>

          {error && (
            <p className="mx-5 mb-4 rounded-2xl bg-red-50 px-5 py-3 text-sm text-red-700">
              Өгөгдөл уншиж чадсангүй: {error}
            </p>
          )}

          <div className="overflow-x-auto border-t border-stone-100">
            <table className="w-full min-w-200 text-left text-sm">
              <thead>
                <tr className="text-xs text-stone-500">
                  <Th k="order_no" sort={sort} onSort={toggleSort}>
                    Дугаар
                  </Th>
                  <Th k="recipient_name" sort={sort} onSort={toggleSort}>
                    Захиалагч
                  </Th>
                  <th className="px-4 py-3 text-xs font-semibold tracking-widest">ХЭЛБЭР</th>
                  <Th k="scheduled_at" sort={sort} onSort={toggleSort}>
                    Цаг
                  </Th>
                  <Th k="total" sort={sort} onSort={toggleSort} right>
                    Дүн
                  </Th>
                  <Th k="status" sort={sort} onSort={toggleSort}>
                    Төлөв
                  </Th>
                </tr>
              </thead>
              <tbody>
                {orders === null && !error && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-stone-500">
                      Уншиж байна…
                    </td>
                  </tr>
                )}
                {view.map((o) => (
                  <tr
                    key={o.id}
                    onClick={() => setOpen(o)}
                    className="cursor-pointer border-t border-stone-100 hover:bg-stone-50"
                  >
                    <td className="px-4 py-4 font-semibold">{o.order_no}</td>
                    <td className="px-4 py-4">{o.recipient_name}</td>
                    <td className="px-4 py-4">
                      <FulfillIcon type={o.fulfillment} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-4">{fmtDate(o.scheduled_at ?? o.created_at)}</td>
                    <td className="px-4 py-4 text-right">{formatMNT(o.total)}</td>
                    <td className="px-4 py-4">
                      <StatusChip status={o.status} fulfillment={o.fulfillment} />
                    </td>
                  </tr>
                ))}
                {orders && view.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-stone-500">
                      Захиалга олдсонгүй.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-stone-100 px-5 py-4 text-sm text-stone-500">
            <span>
              {rows.length} мөр · {cur}/{pages} хуудас
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={cur <= 1}
                onClick={() => setPage(cur - 1)}
                className="rounded-full p-2 hover:bg-stone-100 disabled:opacity-30"
                aria-label="Өмнөх"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                disabled={cur >= pages}
                onClick={() => setPage(cur + 1)}
                className="rounded-full p-2 hover:bg-stone-100 disabled:opacity-30"
                aria-label="Дараах"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {open && <Detail order={open} onClose={() => setOpen(null)} onChanged={onChanged} />}
    </AdminLayout>
  )
}