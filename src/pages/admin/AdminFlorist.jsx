import { useEffect, useState } from 'react'
import { ChevronDown, Clock, Flower2, RefreshCw, Scissors, Search, Store, Truck, X } from 'lucide-react'
import AdminLayout from './AdminLayout'
import BouquetArt from '../../components/BouquetArt'
import QtyStepper from '../../components/QtyStepper'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabaseClient'
import { formatMNT } from '../../lib/format'

const TABS = [
  { key: 'prep', label: 'Бэлтгэх захиалга' },
  { key: 'sale', label: 'Дэлгүүрийн борлуулалт' },
  { key: 'income', label: 'Орлого' },
]

// Захиалгын төлвүүд. Төлвийн нэр өөр бол зөвхөн энд засна.
const STATUS = {
  new: ['paid'],
  preparing: ['preparing'],
  ready: ['ready_for_pickup', 'ready', 'pickup_ready'],
  out: ['out_for_delivery', 'delivering', 'on_delivery', 'dispatched'],
  done: ['completed', 'delivered', 'picked_up', 'done'],
}
const HIDDEN = ['cancelled', 'canceled', 'expired', 'pending']

const METHODS = { cash: 'Бэлэн мөнгө', card: 'Карт', transfer: 'Шилжүүлэг' }

const card = 'rounded-3xl bg-white p-6 shadow-sm'
const inputCls = 'w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-sm outline-none focus:border-brand'

const pad = (n) => String(n).padStart(2, '0')
const dayKey = (v) => {
  const d = new Date(v)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const timeOf = (v) => `${pad(new Date(v).getHours())}:${pad(new Date(v).getMinutes())}`
const shiftDay = (n) => dayKey(Date.now() + n * 86400000)

function dayLabel(v) {
  const k = dayKey(v)
  if (k === shiftDay(0)) return 'Өнөөдөр'
  if (k === shiftDay(1)) return 'Маргааш'
  return k
}

function groupOf(o) {
  for (const [group, list] of Object.entries(STATUS)) if (list.includes(o.status)) return group
  return HIDDEN.includes(o.status) ? null : 'new'
}

// composition-ийн бүтэц ямар ч байсан нэр, тоог нь гаргаж авна
function compositionLines(c) {
  const list = Array.isArray(c) ? c : Array.isArray(c?.items) ? c.items : Array.isArray(c?.flowers) ? c.flowers : []
  return list
    .map((e) => (e && typeof e === 'object' ? [e.name ?? e.flower_name ?? e.flowerName, e.qty ?? e.quantity] : null))
    .filter((e) => e && e[0])
    .map(([name, qty]) => (qty ? `${name} × ${qty}` : String(name)))
}

// Захиалгын нэг баглааны зургийг олно: бэлэн баглаа эсвэл өөрөө зохиосон баглаа
function ItemPicture({ item, lookup, className }) {
  const box = className ?? 'flex aspect-4/5 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-blush/30'
  const ready = lookup.bouquets[item.bouquet_id]

  if (ready?.isPhoto) return <img src={ready.image_url} alt={item.name_snapshot} className={box + ' h-full w-full object-cover'} />

  const c = item.composition
  const list = Array.isArray(c) ? c : (c?.art ?? c?.items ?? c?.flowers ?? [])
  const art = ready
    ? ready.items
    : list
        .filter((e) => e && typeof e === 'object' && (e.qty ?? e.quantity))
        .map((e) => {
          const f = lookup.flowers[e.id ?? e.flower_id] ?? lookup.flowersByName[e.name ?? e.flower_name]
          return {
            id: e.id ?? e.flower_id ?? e.name,
            color: e.color ?? f?.color,
            image: e.image ?? f?.bouquet_image_url ?? f?.image_url,
            qty: e.qty ?? e.quantity,
          }
        })
        .filter((e) => e.image || e.color)

  if (art.length === 0) return <div className={box + ' text-center text-[10px] text-stone-500'}>Зураггүй</div>

  const d = ready ?? (Array.isArray(c) ? {} : (c ?? {}))
  const accessories = ready ? ready.accessories : d.accessories
  return (
    <div className={box}>
      <BouquetArt
        items={art}
        fancy={ready ? ready.fancy : (d.fancy ?? d.wrapping === 'fancy')}
        wrapColor={ready ? ready.wrap_color || undefined : d.wrapColor}
        ribbonColor={ready ? ready.ribbon_color || undefined : d.ribbonColor}
        accessories={accessories}
        hasCard={(accessories?.card ?? 0) > 0}
        positions={ready ? undefined : d.positions}
        className="w-full bg-transparent"
      />
    </div>
  )
}

function Stat({ label, value, tone = '' }) {
  return (
    <div className={card + ' p-5!'}>
      <p className="text-xs text-stone-500">{label}</p>
      <p className={'font-serif text-3xl font-semibold ' + tone}>{value}</p>
    </div>
  )
}

/* =====================  1. Бэлтгэх захиалга  ===================== */
const GROUPS = [
  { key: 'new', title: 'Шинэ захиалга', hint: 'Төлбөр орсон, бэлтгэж эхлээгүй', dot: 'bg-amber-400' },
  { key: 'preparing', title: 'Бэлтгэж байна', hint: 'Флорист бэлтгэж буй баглаа', dot: 'bg-sky-400' },
  { key: 'ready', title: 'Авахад бэлэн', hint: 'Хэрэглэгч ирж авна', dot: 'bg-purple-400' },
  { key: 'out', title: 'Хүргэлтэнд гарсан', hint: 'Хүргэгч гарсан', dot: 'bg-green-500' },
]
const DONE_GROUP = { key: 'done', title: 'Дууссан', hint: 'Сүүлийн 30 захиалга', dot: 'bg-stone-400' }

const isPickup = (o) => String(o.fulfillment).includes('pick')

// Дараагийн алхам. Төлвийн нэр өөр бол зөвхөн энд засна.
function nextStep(o) {
  if (o.group === 'new') return { to: 'preparing', label: 'Бэлтгэж эхлэх' }
  if (o.group === 'preparing')
    return isPickup(o)
      ? { to: 'ready_for_pickup', label: 'Бэлэн болсон' }
      : { to: 'out_for_delivery', label: 'Хүргэлтэнд гаргах' }
  if (o.group === 'ready') return { to: 'completed', label: 'Хүлээлгэн өгсөн' }
  if (o.group === 'out') return { to: 'completed', label: 'Хүргэж дууссан' }
  return null
}

function Tile({ icon, label, value, tone = '' }) {
  const Icon = icon
  return (
    <div className="flex items-center gap-4 py-5">
      <Icon size={24} strokeWidth={1.75} className="text-brand" />
      <div>
        <p className="text-xs text-stone-500">{label}</p>
        <p className={'font-serif text-3xl font-semibold ' + tone}>{value}</p>
      </div>
    </div>
  )
}

function Poster({ order, lookup, now, onOpen }) {
  const first = order.order_items[0]
  const late = (order.group === 'new' || order.group === 'preparing') && new Date(order.scheduled_at) < now
  const pickup = isPickup(order)
  const extra = order.order_items.length - 1

  return (
    <button type="button" onClick={() => onOpen(order.id)} className="group block w-full text-left">
      <div
        className={
          'relative aspect-2/3 w-full overflow-hidden rounded-xl bg-linear-to-b from-blush/30 to-blush/70 transition group-hover:shadow-lg ' +
          (late ? 'ring-2 ring-red-500' : '')
        }
      >
        {first && (
          <ItemPicture
            item={first}
            lookup={lookup}
            className="absolute inset-0 flex items-center justify-center overflow-hidden transition duration-300 group-hover:scale-105"
          />
        )}
        <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold">
          {pickup ? <Store size={12} /> : <Truck size={12} />}
          {pickup ? 'Очиж авна' : 'Хүргэлт'}
        </span>
        <span className="absolute right-0 top-0 rounded-bl-xl bg-ink/85 px-3 py-1.5 text-[11px] font-bold text-white">
          {timeOf(order.scheduled_at)}
        </span>
        <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/75 to-transparent px-3 pb-3 pt-10 text-white">
          {late && <p className="mb-1 text-[11px] font-bold text-red-300">Цаг хэтэрсэн</p>}
          <p className="truncate font-serif text-lg font-semibold leading-tight">
            {first?.name_snapshot}{extra > 0 ? ` +${extra}` : ''}
          </p>
          <p className="truncate text-xs text-white/80">{order.recipient_name} · {dayLabel(order.scheduled_at)}</p>
        </div>
      </div>
    </button>
  )
}

function OrderSheet({ order, lookup, busy, error, onClose, onAdvance }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const step = nextStep(order)
  const pickup = isPickup(order)
  const group = [...GROUPS, DONE_GROUP].find((g) => g.key === order.group)

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-cream p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-widest text-stone-500">БЭЛТГЭХ ХУУДАС · {order.order_no}</p>
            <p className="mt-1 flex items-center gap-2 text-sm font-semibold">
              <span className={'h-2.5 w-2.5 rounded-full ' + group.dot} />
              {group.title}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Хаах" className="rounded-full p-2 hover:bg-stone-200">
            <X size={18} />
          </button>
        </div>

        <div className="mt-4 rounded-2xl bg-white p-4 text-sm">
          <p className="flex items-center gap-2 font-semibold">
            {pickup ? <Store size={16} /> : <Truck size={16} />}
            {pickup ? 'Очиж авна' : 'Хүргэлт'} · {dayLabel(order.scheduled_at)} {timeOf(order.scheduled_at)}
          </p>
          <p className="mt-2 text-stone-600">
            {order.recipient_name} ·{' '}
            <a href={`tel:${order.recipient_phone}`} className="font-semibold text-ink">{order.recipient_phone}</a>
          </p>
          {!pickup && order.address && <p className="text-stone-600">{order.district}, {order.address}</p>}
        </div>

        <ul className="mt-4 space-y-4">
          {order.order_items.map((i, n) => (
            <li key={n} className="flex gap-4">
              <ItemPicture item={i} lookup={lookup} />
              <div className="min-w-0 text-sm">
                <p className="font-semibold">{i.name_snapshot} × {i.qty}</p>
                {compositionLines(i.composition).map((line) => (
                  <p key={line} className="text-xs text-stone-600">· {line}</p>
                ))}
              </div>
            </li>
          ))}
        </ul>

        {order.card_message && (
          <div className="mt-4 rounded-2xl bg-blush/30 p-4 text-sm">
            <p className="text-xs font-semibold tracking-widest text-stone-500">КАРТЫН БИЧВЭР</p>
            <p className="mt-1">{order.card_message}</p>
            {order.card_sender && <p className="mt-1 text-xs text-stone-600">— {order.card_sender}</p>}
          </div>
        )}
        {order.note && <p className="mt-4 rounded-2xl bg-amber-50 p-4 text-sm">Тэмдэглэл: {order.note}</p>}

        {error && <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        {step && (
          <button
            type="button"
            disabled={busy}
            onClick={() => onAdvance(order, step)}
            className="mt-5 w-full rounded-full bg-brand py-3.5 font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            {busy ? 'Түр хүлээнэ үү…' : step.label}
          </button>
        )}
      </div>
    </div>
  )
}

function PrepTab({ orders, lookup, onChanged }) {
  const { user } = useAuth()
  const [q, setQ] = useState('')
  const [type, setType] = useState('all')
  const [date, setDate] = useState('')
  const [status, setStatus] = useState('new')
  const [openId, setOpenId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(t)
  }, [])

  const all = orders.map((o) => ({ ...o, group: groupOf(o) })).filter((o) => o.group)
  const count = (g) => all.filter((o) => o.group === g).length
  const soon = all.filter((o) => {
    const mins = (new Date(o.scheduled_at) - now) / 60000
    return (o.group === 'new' || o.group === 'preparing') && mins >= 0 && mins <= 120
  }).length

  const needle = q.trim().toLowerCase()
  const shown = all
    .filter(
      (o) =>
        (type === 'all' || (type === 'pickup') === isPickup(o)) &&
        (!date || dayKey(o.scheduled_at) === date) &&
        (!needle ||
          [o.order_no, o.recipient_name, o.recipient_phone, ...o.order_items.map((i) => i.name_snapshot)].some((v) =>
            v?.toLowerCase().includes(needle)
          ))
    )
    .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at))
  const open = all.find((o) => o.id === openId)
  const tabs = [...GROUPS, DONE_GROUP]
  const current = tabs.find((g) => g.key === status)
  const list = shown.filter((o) => o.group === status)
  if (status === 'done') list.reverse().splice(30)

  async function advance(order, step) {
    setBusy(true)
    setError('')
    const { data, error: err } = await supabase.from('orders').update({ status: step.to }).eq('id', order.id).select('id')
    if (err || !data?.length) {
      setError(err?.message ?? 'Өөрчилж чадсангүй. Админ эрх эсвэл policy-г шалгана уу.')
    } else {
      await supabase
        .from('order_status_history')
        .insert({ order_id: order.id, from_status: order.status, to_status: step.to, changed_by: user?.id })
      setOpenId(null)
      onChanged()
    }
    setBusy(false)
  }

  const field = 'rounded-full border border-stone-300 bg-white px-5 py-3 text-sm outline-none focus:border-brand'

  return (
    <>
      <div className="grid border-y border-stone-200 sm:grid-cols-2 lg:grid-cols-4">
        <Tile icon={Scissors} label="Бэлтгэх" value={count('new')} />
        <Tile icon={Flower2} label="Бэлтгэж буй" value={count('preparing')} />
        <Tile icon={Store} label="Авахад бэлэн" value={count('ready')} />
        <Tile icon={Clock} label="Цаг ойртсон (2 цагт)" value={soon} tone={soon ? 'text-red-600' : ''} />
      </div>

      <div className="mt-6 flex flex-wrap items-end gap-3">
        <label className="flex min-w-60 flex-1 items-center gap-3 rounded-full border border-stone-300 bg-white px-5 py-3">
          <Search size={18} className="text-stone-500" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Дугаар, нэр, баглаагаар хайх…"
            className="w-full bg-transparent text-sm outline-none"
          />
        </label>
        <div className="relative">
          <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Хэлбэр" className={field + ' min-w-44 appearance-none pr-12'}>
            <option value="all">Бүх хэлбэр</option>
            <option value="pickup">Очиж авах</option>
            <option value="delivery">Хүргэлт</option>
          </select>
          <ChevronDown size={18} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-stone-500" />
        </div>
        <label className="text-xs font-semibold text-stone-500">
          Авах / хүргэх огноо
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={field + ' mt-1 block font-normal text-ink'} />
        </label>
      </div>
      <div className="mt-6 inline-flex max-w-full flex-wrap rounded-3xl bg-white p-1.5 shadow-sm">
        {tabs.map((g) => {
          const n = shown.filter((o) => o.group === g.key).length
          return (
            <button
              key={g.key}
              type="button"
              onClick={() => setStatus(g.key)}
              className={
                'flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition ' +
                (status === g.key ? 'bg-ink text-white' : 'text-stone-600 hover:text-ink')
              }
            >
              <span className={'h-2.5 w-2.5 rounded-full ' + g.dot} />
              {g.title}
              <span className={'rounded-full px-2 py-0.5 text-xs ' + (status === g.key ? 'bg-white/20' : 'bg-stone-100')}>{n}</span>
            </button>
          )
        })}
      </div>
      <p className="mt-3 text-sm text-stone-600">{current.hint}</p>

      {list.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-stone-300 py-12 text-center text-sm text-stone-500">
          Захиалга алга
        </p>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {list.map((o) => (
            <Poster key={o.id} order={o} lookup={lookup} now={now} onOpen={setOpenId} />
          ))}
        </div>
      )}

      {open && (
        <OrderSheet order={open} lookup={lookup} busy={busy} error={error} onClose={() => setOpenId(null)} onAdvance={advance} />
      )}
    </>
  )
}

/* =====================  2. Дэлгүүрийн борлуулалт  ===================== */
function SalePanel({ flowers, decor, wraps, onSaved }) {
  const [qtys, setQtys] = useState({})
  const [extras, setExtras] = useState({})
  const [wrapId, setWrapId] = useState('')
  const [totalText, setTotalText] = useState('')
  const [method, setMethod] = useState('cash')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // Борлуулсан бүх мөр: цэцэг, чимэглэл, боолт
  const lines = [
    ...flowers
      .filter((f) => qtys[f.id] > 0)
      .map((f) => ({ flower_id: f.id, name: f.name, qty: qtys[f.id], unit_price: f.unit_price })),
    ...decor
      .filter((d) => extras[d.id] > 0)
      .map((d) => ({
        kind: 'extra',
        name: d.color ? `${d.name} (${d.color})` : d.name,
        qty: extras[d.id],
        unit_price: d.price,
      })),
    ...wraps.filter((w) => w.id === wrapId).map((w) => ({ kind: 'wrap', name: w.name, qty: 1, unit_price: w.price })),
  ]
  const sum = lines.reduce((s, l) => s + l.unit_price * l.qty, 0)
  const total = totalText === '' ? sum : Math.round(Number(totalText))

  async function submit() {
    if (lines.length === 0) return setError('Бараагаа сонгоно уу.')
    if (!(total >= 0)) return setError('Дүнгээ зөв бичнэ үү.')
    setSaving(true)
    setError('')
    const { error: err } = await supabase.rpc('record_store_sale', {
      p_items: lines,
      p_total: total,
      p_method: method,
      p_note: note.trim(),
    })
    setSaving(false)
    if (err) return setError(err.message)
    setQtys({})
    setExtras({})
    setWrapId('')
    setTotalText('')
    setNote('')
    onSaved()
  }

  const heading = 'mt-5 text-xs font-semibold tracking-widest text-stone-500'

  return (
    <div className={card}>
      <h2 className="font-serif text-2xl font-semibold">Шинэ борлуулалт</h2>
      <p className="mt-1 text-sm text-stone-600">
        Дэлгүүрээс шууд авсан цэцэг, чимэглэл, боолтыг бүртгэнэ. Цэцгийн нөөцөөс автоматаар хасагдана.
      </p>

      <p className={heading}>ЦЭЦЭГ</p>
      <ul className="mt-2 divide-y divide-stone-100">
        {flowers.map((f) => {
          const available = Math.max(0, f.stock_qty - f.reserved_qty)
          return (
            <li key={f.id} className="flex items-center gap-3 py-2.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-blush/30">
                {f.image_url && <img src={f.image_url} alt="" className="h-full w-full object-contain p-1" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{f.name}</p>
                <p className="text-xs text-stone-500">{formatMNT(f.unit_price)} · Үлдэгдэл {available}</p>
              </div>
              {available > 0 ? (
                <QtyStepper qty={qtys[f.id] ?? 0} max={available} onChange={(q) => setQtys((s) => ({ ...s, [f.id]: q }))} />
              ) : (
                <span className="text-xs font-semibold text-red-600">Дууссан</span>
              )}
            </li>
          )
        })}
      </ul>

      {decor.length > 0 && (
        <>
          <p className={heading}>ЧИМЭГЛЭЛ, ТУУЗ</p>
          <ul className="mt-2 divide-y divide-stone-100">
            {decor.map((d) => (
              <li key={d.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {d.name}
                    {d.color && <span className="font-normal text-stone-500"> · {d.color}</span>}
                  </p>
                  <p className="text-xs text-stone-500">{formatMNT(d.price)}</p>
                </div>
                <QtyStepper qty={extras[d.id] ?? 0} max={10} onChange={(q) => setExtras((s) => ({ ...s, [d.id]: q }))} />
              </li>
            ))}
          </ul>
        </>
      )}

      {wraps.length > 0 && (
        <>
          <p className={heading}>БООЛТ</p>
          <div className="relative mt-2">
            <select
              value={wrapId}
              onChange={(e) => setWrapId(e.target.value)}
              aria-label="Боолт"
              className={inputCls + ' appearance-none pr-12'}
            >
              <option value="">Боолтгүй</option>
              {wraps.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} · {formatMNT(w.price)}
                </option>
              ))}
            </select>
            <ChevronDown size={18} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-stone-500" />
          </div>
        </>
      )}

      <div className="mt-5 space-y-3 border-t border-stone-100 pt-5">
        <div className="flex items-baseline justify-between text-sm">
          <span className="text-stone-600">Нийлбэр (цэцэг, чимэглэл, боолт)</span>
          <b>{formatMNT(sum)}</b>
        </div>
        <label className="block text-sm font-semibold">
          Авсан дүн (хөнгөлөлт, нэмэлт байвал өөрчилнө)
          <input
            type="number"
            min="0"
            className={inputCls + ' mt-1 font-normal'}
            placeholder={String(sum)}
            value={totalText}
            onChange={(e) => setTotalText(e.target.value)}
          />
        </label>
        <div className="flex gap-2">
          {Object.entries(METHODS).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setMethod(key)}
              className={
                'flex-1 rounded-full px-3 py-2.5 text-sm font-semibold ' +
                (method === key ? 'bg-ink text-white' : 'border border-stone-300 text-stone-600')
              }
            >
              {label}
            </button>
          ))}
        </div>
        <input className={inputCls} placeholder="Тэмдэглэл (заавал биш)" value={note} onChange={(e) => setNote(e.target.value)} />
        {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        <button
          type="button"
          disabled={saving}
          onClick={submit}
          className="w-full rounded-full bg-brand py-3.5 font-semibold text-white hover:opacity-90 disabled:opacity-50"
        >
          {saving ? 'Бүртгэж байна…' : `Бүртгэх · ${formatMNT(total)}`}
        </button>
      </div>
    </div>
  )
}

function SalesList({ sales, onChanged }) {
  const [error, setError] = useState('')
  const [confirmId, setConfirmId] = useState(null)

  async function voidSale(id) {
    setError('')
    const { error: err } = await supabase.rpc('void_store_sale', { p_id: id })
    setConfirmId(null)
    if (err) return setError(err.message)
    onChanged()
  }

  const todayTotal = sales
    .filter((s) => !s.voided_at && dayKey(s.sold_at) === shiftDay(0))
    .reduce((sum, s) => sum + s.total, 0)

  return (
    <div className={card + ' self-start'}>
      <div className="flex items-baseline justify-between">
        <h2 className="font-serif text-2xl font-semibold">Сүүлийн борлуулалт</h2>
        <span className="text-sm text-stone-600">Өнөөдөр: <b>{formatMNT(todayTotal)}</b></span>
      </div>
      {error && <p className="mt-3 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <ul className="mt-4 divide-y divide-stone-100">
        {sales.slice(0, 30).map((s) => (
          <li key={s.id} className={'py-3 text-sm ' + (s.voided_at ? 'opacity-50' : '')}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className={'font-semibold ' + (s.voided_at ? 'line-through' : '')}>{formatMNT(s.total)} · {METHODS[s.method] ?? s.method}</p>
                <p className="text-xs text-stone-500">{dayKey(s.sold_at)} {timeOf(s.sold_at)}{s.note ? ` · ${s.note}` : ''}</p>
                <p className="mt-1 text-xs text-stone-600">{s.items.map((i) => `${i.name} × ${i.qty}`).join(', ')}</p>
              </div>
              {s.voided_at ? (
                <span className="text-xs font-semibold text-stone-500">Цуцалсан</span>
              ) : confirmId === s.id ? (
                <span className="flex shrink-0 gap-2 text-xs font-semibold">
                  <button type="button" onClick={() => voidSale(s.id)} className="text-red-600">Тийм</button>
                  <button type="button" onClick={() => setConfirmId(null)} className="text-stone-500">Үгүй</button>
                </span>
              ) : (
                <button type="button" onClick={() => setConfirmId(s.id)} className="shrink-0 text-xs font-semibold text-stone-500 hover:text-red-600">
                  Цуцлах
                </button>
              )}
            </div>
          </li>
        ))}
        {sales.length === 0 && <li className="py-8 text-center text-sm text-stone-500">Борлуулалт бүртгээгүй байна.</li>}
      </ul>
    </div>
  )
}

/* =====================  3. Орлого  ===================== */
function IncomeTab({ orders, sales }) {
  const [from, setFrom] = useState(shiftDay(-29))
  const [to, setTo] = useState(shiftDay(0))

  const inRange = (key) => key >= from && key <= to
  const online = orders.filter((o) => o.paid_at && !HIDDEN.includes(o.status) && inRange(dayKey(o.paid_at)))
  const store = sales.filter((s) => !s.voided_at && inRange(dayKey(s.sold_at)))
  const sum = (list) => list.reduce((s, x) => s + x.total, 0)

  const days = {}
  const slot = (k) => (days[k] ??= { online: 0, onlineN: 0, store: 0, storeN: 0 })
  online.forEach((o) => {
    const d = slot(dayKey(o.paid_at))
    d.online += o.total
    d.onlineN += 1
  })
  store.forEach((s) => {
    const d = slot(dayKey(s.sold_at))
    d.store += s.total
    d.storeN += 1
  })
  const rows = Object.entries(days).sort((a, b) => b[0].localeCompare(a[0]))

  const dateField = 'mt-1 block rounded-2xl border border-stone-300 bg-white px-4 py-3 text-sm font-normal outline-none focus:border-brand'

  return (
    <>
      <div className="flex flex-wrap gap-4">
        <label className="text-sm font-semibold">
          Эхлэх огноо
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={dateField} />
        </label>
        <label className="text-sm font-semibold">
          Дуусах огноо
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={dateField} />
        </label>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <Stat label="Нийт орлого" value={formatMNT(sum(online) + sum(store))} />
        <Stat label={`Онлайн захиалга · ${online.length}`} value={formatMNT(sum(online))} />
        <Stat label={`Дэлгүүрийн борлуулалт · ${store.length}`} value={formatMNT(sum(store))} />
      </div>

      <div className="mt-6 overflow-x-auto rounded-3xl bg-white shadow-sm">
        <table className="w-full min-w-140 text-left text-sm">
          <thead>
            <tr className="text-xs text-stone-500">
              {['Огноо', 'Онлайн', 'Дэлгүүр', 'Нийт'].map((h) => (
                <th key={h} className="px-5 py-3 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([k, d]) => (
              <tr key={k} className="border-t border-stone-100">
                <td className="px-5 py-3 font-semibold">{k}</td>
                <td className="px-5 py-3">{formatMNT(d.online)} <span className="text-xs text-stone-500">({d.onlineN})</span></td>
                <td className="px-5 py-3">{formatMNT(d.store)} <span className="text-xs text-stone-500">({d.storeN})</span></td>
                <td className="px-5 py-3 font-semibold">{formatMNT(d.online + d.store)}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={4} className="py-10 text-center text-stone-500">Энэ хугацаанд орлого алга.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}

/* ---------- Хуудас ---------- */
export default function AdminFlorist() {
  const [tab, setTab] = useState('prep')
  const [version, setVersion] = useState(0)
  const [data, setData] = useState({ orders: [], sales: [], flowers: [], decor: [], wraps: [], lookup: { bouquets: {}, flowers: {}, flowersByName: {} } })
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')

  const reload = () => setVersion((v) => v + 1)

  useEffect(() => {
    let alive = true
    async function load() {
      const [o, s, f, all, dec, wr] = await Promise.all([
        supabase
          .from('orders')
          .select('*, order_items ( name_snapshot, qty, composition, bouquet_id )')
          .not('paid_at', 'is', null)
          .order('scheduled_at'),
        supabase.from('store_sales').select('*').order('sold_at', { ascending: false }),
        supabase
          .from('flowers')
          .select('id, name, unit_price, stock_qty, reserved_qty, image_url')
          .eq('is_active', true)
          .order('name'),
        supabase.from('flowers').select('id, name, color, image_url, bouquet_image_url'),
        supabase.from('decorations').select('id, name, color, price').eq('is_active', true).order('name'),
        supabase.from('wrappings').select('id, name, price').eq('is_active', true).order('price'),
      ])
      const err = o.error ?? s.error ?? f.error ?? all.error ?? dec.error ?? wr.error
      if (err) return alive && setError(err.message)

      // Бэлэн баглаатай захиалгын зураг, найрлагыг авна
      const ids = [...new Set(o.data.flatMap((x) => x.order_items.map((i) => i.bouquet_id)).filter(Boolean))]
      const bouquets = {}
      if (ids.length) {
        const { data: b } = await supabase
          .from('bouquets')
          .select(
            'id, image_url, accessories, wrap_color, ribbon_color, wrappings ( name ), bouquet_items ( qty, flowers ( id, color, image_url, bouquet_image_url ) )'
          )
          .in('id', ids)
        for (const x of b ?? []) {
          const items = x.bouquet_items
            .filter((i) => i.flowers)
            .map((i) => ({
              id: i.flowers.id,
              color: i.flowers.color,
              image: i.flowers.bouquet_image_url || i.flowers.image_url,
              qty: i.qty,
            }))
          bouquets[x.id] = {
            image_url: x.image_url,
            isPhoto: !!x.image_url && items.length === 0,
            accessories: x.accessories ?? {},
            wrap_color: x.wrap_color,
            ribbon_color: x.ribbon_color,
            fancy: x.wrappings?.name === 'Гоёлын боолт',
            items,
          }
        }
      }
      if (!alive) return
      setError('')
      setData({
        orders: o.data,
        sales: s.data,
        flowers: f.data,
        decor: dec.data,
        wraps: wr.data,
        lookup: {
          bouquets,
          flowers: Object.fromEntries(all.data.map((x) => [x.id, x])),
          flowersByName: Object.fromEntries(all.data.map((x) => [x.name, x])),
        },
      })
      setLoaded(true)
    }
    load()
    return () => {
      alive = false
    }
  }, [version])

  // Шинэ захиалгыг харахын тулд минут тутам шинэчилнэ
  useEffect(() => {
    const t = setInterval(() => setVersion((v) => v + 1), 60000)
    return () => clearInterval(t)
  }, [])

  return (
    <AdminLayout>
      <div className="mx-auto max-w-[1600px]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-stone-500">БАГЛАА БЭЛТГЭХ</p>
            <h1 className="mt-1 font-serif text-5xl font-semibold">Флорист</h1>
          </div>
          <button type="button" onClick={reload} className="flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold shadow-sm">
            <RefreshCw size={16} /> Шинэчлэх
          </button>
        </div>

        <div className="mt-6 inline-flex flex-wrap rounded-full bg-white p-1.5 shadow-sm">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={
                'rounded-full px-5 py-2.5 text-sm font-semibold transition ' +
                (tab === t.key ? 'bg-ink text-white' : 'text-stone-600 hover:text-ink')
              }
            >
              {t.label}
            </button>
          ))}
        </div>

        {error && <p className="mt-5 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">Өгөгдөл уншиж чадсангүй: {error}</p>}

        <div className="mt-6">
          {!loaded && !error && <p className="py-10 text-center text-stone-500">Уншиж байна…</p>}
          {loaded && tab === 'prep' && <PrepTab orders={data.orders} lookup={data.lookup} onChanged={reload} />}
          {loaded && tab === 'sale' && (
            <div className="grid items-start gap-6 xl:grid-cols-2">
              <SalePanel flowers={data.flowers} decor={data.decor} wraps={data.wraps} onSaved={reload} />
              <SalesList sales={data.sales} onChanged={reload} />
            </div>
          )}
          {loaded && tab === 'income' && <IncomeTab orders={data.orders} sales={data.sales} />}
        </div>
      </div>
    </AdminLayout>
  )
}