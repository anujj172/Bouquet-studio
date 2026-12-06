import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, Flower2, History, Minus, Plus, SlidersHorizontal, X } from 'lucide-react'
import AdminLayout from './AdminLayout'
import { supabase } from '../../lib/supabaseClient'

const OFFSET = 8 * 60 * 60 * 1000
const LOW = 5

// sign: 1 бол зөвхөн нэмэх, -1 бол зөвхөн хасах, 0 бол аль ч
const REASONS = [
  { key: 'arrived', label: 'Шинээр ирсэн', reason: 'restock', note: null, sign: 1 },
  { key: 'damaged', label: 'Гэмтсэн / гандсан', reason: 'damage', note: null, sign: -1 },
  { key: 'count', label: 'Тооллогын зөрүү', reason: 'adjust', note: 'Тооллогын зөрүү', sign: 0 },
  { key: 'other', label: 'Бусад', reason: 'adjust', note: 'Бусад', sign: 0 },
]
const REASON_LABEL = {
  restock: 'Шинээр ирсэн',
  order: 'Захиалга',
  release: 'Нөөц буцаасан',
  damage: 'Гэмтсэн / гандсан',
  adjust: 'Тохируулга',
}

const avail = (f) => Math.max(0, (Number(f.stock_qty) || 0) - (Number(f.reserved_qty) || 0))

function fmt(iso) {
  const d = new Date(new Date(iso).getTime() + OFFSET)
  const p = (n) => String(n).padStart(2, '0')
  return `${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`
}

const inputCls = 'w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-sm outline-none focus:border-brand'

function Thumb({ src }) {
  return (
    <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blush/30">
      {src ? (
        <img src={src} alt="" className="h-full w-full object-contain" />
      ) : (
        <Flower2 size={20} className="text-stone-400" />
      )}
    </span>
  )
}

/* ---------- Тохируулах цонх ---------- */
function AdjustDialog({ flower, onClose, onDone }) {
  const [deltaStr, setDeltaStr] = useState('0')
  const [reasonKey, setReasonKey] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const delta = /^-?\d+$/.test(deltaStr) ? Number(deltaStr) : 0
  const current = avail(flower)
  const next = current + delta

  const add = (n) => setDeltaStr(String(delta + n))

  async function save() {
    const r = REASONS.find((x) => x.key === reasonKey)
    if (delta === 0) return setError('Өөрчлөх тоогоо оруулна уу.')
    if (!r) return setError('Шалтгаанаа сонгоно уу.')
    if (r.sign === 1 && delta < 0) return setError('«Шинээр ирсэн» үед тоо нэмэгдэх ёстой.')
    if (r.sign === -1 && delta > 0) return setError('«Гэмтсэн / гандсан» үед тоо хасагдах ёстой.')
    if (next < 0) return setError('Үлдэгдэл 0-ээс доош орохгүй.')

    setSaving(true)
    setError('')
    const { error: err } = await supabase.rpc('admin_adjust_stock', {
      p_flower: flower.id,
      p_delta: delta,
      p_reason: r.reason,
      p_note: r.note,
    })
    setSaving(false)
    if (err) {
      setError(
        err.message.includes('not enough stock')
          ? 'Захиалгад нөөцөлсөн хэмжээнээс бага болгох боломжгүй.'
          : err.message
      )
      return
    }
    onDone()
  }

  const chip = 'rounded-full bg-green-100 px-5 py-2.5 text-sm font-semibold text-green-900 hover:bg-green-200'

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4">
      <button type="button" aria-label="Хаах" className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-xl rounded-3xl bg-cream p-7 shadow-xl sm:p-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Хаах"
          className="absolute right-5 top-5 rounded-full p-2 hover:bg-stone-100"
        >
          <X size={20} />
        </button>
        <h2 className="pr-10 font-serif text-3xl font-semibold">{flower.name}</h2>

        <div className="mt-6 flex items-center justify-between gap-4 rounded-3xl bg-blush/25 p-5">
          <div>
            <p className="text-sm text-stone-600">
              Одоо: {current} → Шинэ: <b className="text-ink">{Math.max(0, next)}</b>
            </p>
            <p className={'mt-2 text-3xl font-bold ' + (next < 0 ? 'text-red-600' : '')}>{next}</p>
          </div>
          <div className="flex items-center gap-1 rounded-full bg-white p-1.5 shadow-sm">
            <button
              type="button"
              onClick={() => add(-1)}
              aria-label="Хасах"
              className="flex h-11 w-11 items-center justify-center rounded-full text-stone-500 hover:bg-stone-100"
            >
              <Minus size={18} />
            </button>
            <input
              value={deltaStr}
              onChange={(e) => {
                const v = e.target.value
                if (/^-?\d*$/.test(v)) setDeltaStr(v === '' || v === '-' ? v : String(Number(v)))
              }}
              onBlur={() => {
                if (!/^-?\d+$/.test(deltaStr)) setDeltaStr('0')
              }}
              inputMode="numeric"
              aria-label="Өөрчлөх тоо"
              className="w-14 bg-transparent text-center text-base font-semibold outline-none"
            />
            <button
              type="button"
              onClick={() => add(1)}
              aria-label="Нэмэх"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-brand text-white"
            >
              <Plus size={18} />
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          {[-10, -1, 10, 50].map((n) => (
            <button key={n} type="button" onClick={() => add(n)} className={chip}>
              {n > 0 ? '+' + n : n}
            </button>
          ))}
        </div>

        <label className="mt-6 block">
          <span className="text-sm font-semibold">
            Шалтгаан <span className="text-brand">*</span>
          </span>
          <div className="relative mt-2">
            <select
              value={reasonKey}
              onChange={(e) => setReasonKey(e.target.value)}
              className={inputCls + ' appearance-none pr-11'}
            >
              <option value="">Сонгох</option>
              {REASONS.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.label}
                </option>
              ))}
            </select>
            <ChevronDown
              size={18}
              className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-stone-500"
            />
          </div>
        </label>

        {error && <p className="mt-5 rounded-2xl bg-red-50 px-5 py-3 text-sm text-red-700">{error}</p>}

        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-full px-6 py-3 text-sm font-semibold hover:bg-stone-100">
            Болих
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={save}
            className="rounded-full bg-brand px-7 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? 'Хадгалж байна…' : 'Хадгалах'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ---------- Хуудас ---------- */
export default function AdminStock() {
  const [flowers, setFlowers] = useState(null)
  const [moves, setMoves] = useState([])
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  const [editing, setEditing] = useState(null)

  useEffect(() => {
    let alive = true
    Promise.all([
      supabase.from('flowers').select('id, name, image_url, stock_qty, reserved_qty, is_active'),
      supabase
        .from('stock_movements')
        .select('id, delta, reason, note, created_at, flowers(name), creator:profiles!created_by(full_name)')
        .order('created_at', { ascending: false })
        .limit(30),
    ]).then(([f, m]) => {
      if (!alive) return
      const err = f.error ?? m.error
      if (err) {
        setError(err.message)
        return
      }
      setError('')
      setFlowers(f.data ?? [])
      setMoves(m.data ?? [])
    })
    return () => {
      alive = false
    }
  }, [version])

  const list = useMemo(
    () => (flowers ?? []).filter((f) => f.is_active !== false).sort((a, b) => avail(a) - avail(b)),
    [flowers]
  )
  const max = Math.max(1, ...list.map(avail))

  return (
    <AdminLayout>
      <div className="mx-auto max-w-7xl">
        <p className="text-xs font-semibold tracking-[0.2em] text-stone-500">АГУУЛАХ</p>
        <h1 className="mt-1 font-serif text-5xl font-semibold">Нөөц</h1>

        {error && (
          <p className="mt-6 rounded-2xl bg-red-50 px-5 py-3 text-sm text-red-700">
            Өгөгдөл уншиж чадсангүй: {error}
          </p>
        )}

        <div className="mt-8 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
          <div className="space-y-3 rounded-3xl bg-white p-4 shadow-sm sm:p-5">
            {flowers === null && !error && <p className="p-5 text-stone-500">Уншиж байна…</p>}
            {list.map((f) => {
              const n = avail(f)
              const low = n <= LOW
              return (
                <div
                  key={f.id}
                  className={
                    'flex flex-wrap items-center gap-4 rounded-3xl px-4 py-4 sm:flex-nowrap ' +
                    (low ? 'border border-red-200 bg-red-50' : '')
                  }
                >
                  <Thumb src={f.image_url} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="truncate text-base font-semibold">{f.name}</p>
                      <b className={'text-xl ' + (low ? 'text-red-600' : '')}>{n}</b>
                    </div>
                    <div className="mt-2 h-2 rounded-full bg-stone-100">
                      <div
                        className={'h-2 rounded-full ' + (low ? 'bg-red-600' : 'bg-green-800/80')}
                        style={{ width: `${n === 0 ? 3 : Math.max(5, (n / max) * 100)}%` }}
                      />
                    </div>
                    {low && (
                      <p className="mt-2 text-sm text-red-600">
                        {n === 0 ? 'Дууссан' : 'Дуусах дөхсөн'} — нийлүүлэгчтэй холбогдоно уу
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditing(f)}
                    className="inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white px-5 py-2.5 text-sm font-semibold hover:bg-stone-50"
                  >
                    <SlidersHorizontal size={16} /> Тохируулах
                  </button>
                </div>
              )
            })}
            {flowers && list.length === 0 && <p className="p-5 text-stone-500">Цэцэг алга.</p>}
          </div>

          <div className="self-start rounded-3xl bg-white p-6 shadow-sm">
            <h2 className="flex items-center gap-3 font-serif text-2xl font-semibold">
              <History size={22} className="text-brand" /> Хөдөлгөөний түүх
            </h2>
            <ul className="mt-5 divide-y divide-stone-100">
              {moves.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-3 py-4">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{m.flowers?.name ?? 'Цэцэг'}</p>
                    <p className="mt-1 text-xs text-stone-500">
                      {fmt(m.created_at)} · {m.note ?? REASON_LABEL[m.reason] ?? m.reason}
                      {m.creator?.full_name ? ` · ${m.creator.full_name}` : ''}
                    </p>
                  </div>
                  <span
                    className={
                      'shrink-0 rounded-full px-3 py-1 text-xs font-bold ' +
                      (m.delta > 0 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-700')
                    }
                  >
                    {m.delta > 0 ? '+' + m.delta : m.delta}
                  </span>
                </li>
              ))}
              {moves.length === 0 && <li className="py-4 text-sm text-stone-500">Түүх хоосон байна.</li>}
            </ul>
          </div>
        </div>
      </div>

      {editing && (
        <AdjustDialog
          key={editing.id}
          flower={editing}
          onClose={() => setEditing(null)}
          onDone={() => {
            setEditing(null)
            setVersion((v) => v + 1)
          }}
        />
      )}
    </AdminLayout>
  )
}