import { useEffect, useMemo, useState } from 'react'
import { ArrowDownUp, Package, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import AdminLayout from './AdminLayout'
import { supabase } from '../../lib/supabaseClient'
import { formatMNT } from '../../lib/format'

const TYPES = [
  { value: 'ribbon', label: 'Тууз' },
  { value: 'greenery', label: 'Ногоон навч' },
  { value: 'filler', label: 'Дүүргэгч' },
  { value: 'card', label: 'Карт' },
]
const typeLabel = (t) => TYPES.find((x) => x.value === t)?.label ?? t

const inputCls = 'w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-sm outline-none focus:border-brand'

/* ---------- Жижиг хэсгүүд ---------- */
function Th({ k, sort, onSort, children }) {
  return (
    <th className="px-4 py-3 font-semibold">
      <button type="button" onClick={() => onSort(k)} className="inline-flex items-center gap-1.5 hover:text-ink">
        {children}
        <ArrowDownUp size={13} className={sort.key === k ? 'text-brand' : 'text-stone-400'} />
      </button>
    </th>
  )
}

function Field({ label, required, children }) {
  return (
    <label className="block">
      <span className="text-sm font-semibold">
        {label} {required && <span className="text-brand">*</span>}
      </span>
      <div className="mt-2">{children}</div>
    </label>
  )
}

function Toggle({ checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={'relative h-7 w-12 shrink-0 rounded-full transition ' + (checked ? 'bg-brand' : 'bg-stone-300')}
    >
      <span
        className={
          'absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ' + (checked ? 'left-6' : 'left-1')
        }
      />
    </button>
  )
}

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4">
      <button type="button" aria-label="Хаах" className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative max-h-full w-full max-w-lg overflow-y-auto rounded-3xl bg-cream p-7 shadow-xl sm:p-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Хаах"
          className="absolute right-5 top-5 rounded-full p-2 hover:bg-stone-100"
        >
          <X size={20} />
        </button>
        <h2 className="pr-10 font-serif text-3xl font-semibold">{title}</h2>
        {children}
      </div>
    </div>
  )
}

function FormButtons({ onClose, saving }) {
  return (
    <div className="mt-6 flex justify-end gap-3">
      <button type="button" onClick={onClose} className="rounded-full px-6 py-3 text-sm font-semibold hover:bg-stone-100">
        Болих
      </button>
      <button
        type="submit"
        disabled={saving}
        className="rounded-full bg-brand px-7 py-3 text-sm font-semibold text-white disabled:opacity-50"
      >
        {saving ? 'Хадгалж байна…' : 'Хадгалах'}
      </button>
    </div>
  )
}

const dupMessage = (err) =>
  err.code === '23505' ? 'Ийм нэртэй бичлэг аль хэдийн байна.' : (err.message ?? 'Алдаа гарлаа.')

/* ---------- Боолт засах ---------- */
function WrappingForm({ wrapping, onClose, onSaved }) {
  const [name, setName] = useState(wrapping.name)
  const [description, setDescription] = useState(wrapping.description ?? '')
  const [price, setPrice] = useState(String(wrapping.price))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    const p = Number(price)
    if (!name.trim()) return setError('Нэрээ бичнэ үү.')
    if (!Number.isInteger(p) || p < 0) return setError('Үнэ нь 0 эсвэл түүнээс их бүхэл тоо байх ёстой.')
    setSaving(true)
    setError('')
    const { data, error: err } = await supabase
      .from('wrappings')
      .update({ name: name.trim(), description: description.trim() || null, price: p })
      .eq('id', wrapping.id)
      .select('id')
    if (err || !data?.length) {
      setError(err ? dupMessage(err) : 'Хадгалагдсангүй. Админ эрх эсвэл policy-г шалгана уу.')
      setSaving(false)
      return
    }
    onSaved()
  }

  return (
    <Modal title="Боолт засах" onClose={onClose}>
      <form onSubmit={submit} className="mt-6 space-y-5">
        <Field label="Нэр" required>
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <Field label="Тайлбар">
          <input className={inputCls} value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <div className="w-1/2 pr-2">
          <Field label="Үнэ (₮)">
            <input
              className={inputCls}
              inputMode="numeric"
              value={price}
              onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))}
            />
          </Field>
        </div>
        {error && <p className="rounded-2xl bg-red-50 px-5 py-3 text-sm text-red-700">{error}</p>}
        <FormButtons onClose={onClose} saving={saving} />
      </form>
    </Modal>
  )
}

/* ---------- Чимэглэл нэмэх / засах ---------- */
function DecorForm({ decor, onClose, onSaved }) {
  const [name, setName] = useState(decor?.name ?? '')
  const [price, setPrice] = useState(decor ? String(decor.price) : '0')
  const [type, setType] = useState(decor?.type ?? 'greenery')
  const [stock, setStock] = useState(decor ? String(decor.stock_qty) : '0')
  const [active, setActive] = useState(decor?.is_active ?? true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    const p = Number(price)
    const s = Number(stock)
    if (!name.trim()) return setError('Нэрээ бичнэ үү.')
    if (!Number.isInteger(p) || p < 0) return setError('Үнэ нь 0 эсвэл түүнээс их бүхэл тоо байх ёстой.')
    if (!Number.isInteger(s) || s < 0) return setError('Нөөц нь 0 эсвэл түүнээс их бүхэл тоо байх ёстой.')

    setSaving(true)
    setError('')
    const payload = { name: name.trim(), price: p, type, stock_qty: s, is_active: active }
    const q = decor
      ? supabase.from('decorations').update(payload).eq('id', decor.id)
      : supabase.from('decorations').insert(payload)
    const { data, error: err } = await q.select('id')
    if (err || !data?.length) {
      setError(err ? dupMessage(err) : 'Хадгалагдсангүй. Админ эрх эсвэл policy-г шалгана уу.')
      setSaving(false)
      return
    }
    onSaved()
  }

  return (
    <Modal title={decor ? 'Чимэглэл засах' : 'Шинэ чимэглэл'} onClose={onClose}>
      <form onSubmit={submit} className="mt-6 space-y-5">
        <Field label="Нэр" required>
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Үнэ (₮)">
            <input
              className={inputCls}
              inputMode="numeric"
              value={price}
              onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))}
            />
          </Field>
          <Field label="Төрөл">
            <select value={type} onChange={(e) => setType(e.target.value)} className={inputCls}>
              {TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="w-1/2 pr-2">
          <Field label="Нөөц">
            <input
              className={inputCls}
              inputMode="numeric"
              value={stock}
              onChange={(e) => setStock(e.target.value.replace(/\D/g, ''))}
            />
          </Field>
        </div>
        <div className="flex items-center justify-between gap-4 rounded-2xl bg-blush/30 px-5 py-4">
          <p className="text-sm font-semibold">Баглаа зохиогчид харуулах</p>
          <Toggle checked={active} onChange={setActive} />
        </div>
        {error && <p className="rounded-2xl bg-red-50 px-5 py-3 text-sm text-red-700">{error}</p>}
        <FormButtons onClose={onClose} saving={saving} />
      </form>
    </Modal>
  )
}

/* ---------- Устгах цонх ---------- */
function DeleteDialog({ decor, onClose, onDone }) {
  const [busy, setBusy] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [error, setError] = useState('')

  async function remove() {
    setBusy(true)
    setError('')
    const { data, error: err } = await supabase.from('decorations').delete().eq('id', decor.id).select('id')
    setBusy(false)
    if (err) {
      if (err.code === '23503') setBlocked(true)
      else setError(err.message)
      return
    }
    if (!data?.length) {
      setError('Устгагдсангүй. Админ эрх эсвэл policy-г шалгана уу.')
      return
    }
    onDone()
  }

  async function deactivate() {
    setBusy(true)
    const { error: err } = await supabase.from('decorations').update({ is_active: false }).eq('id', decor.id)
    setBusy(false)
    if (err) setError(err.message)
    else onDone()
  }

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4">
      <button type="button" aria-label="Хаах" className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-3xl bg-white p-7 shadow-xl">
        {blocked ? (
          <>
            <h3 className="font-serif text-2xl font-semibold">Устгах боломжгүй</h3>
            <p className="mt-3 text-sm text-stone-600">
              «{decor.name}» ашиглагдсан тул устгаж болохгүй. Оронд нь идэвхгүй болговол баглаа зохиогчид харагдахгүй.
            </p>
          </>
        ) : (
          <>
            <h3 className="font-serif text-2xl font-semibold">Чимэглэл устгах уу?</h3>
            <p className="mt-3 text-sm text-stone-600">«{decor.name}» бүр мөсөн устгагдана.</p>
          </>
        )}
        {error && <p className="mt-4 rounded-2xl bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-full px-5 py-2.5 text-sm font-semibold hover:bg-stone-100">
            Болих
          </button>
          {blocked ? (
            <button
              type="button"
              disabled={busy}
              onClick={deactivate}
              className="rounded-full bg-ink px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              Идэвхгүй болгох
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={remove}
              className="rounded-full bg-red-600 px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy ? 'Устгаж байна…' : 'Устгах'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

/* ---------- Хуудас ---------- */
export default function AdminDecor() {
  const [wrappings, setWrappings] = useState(null)
  const [decors, setDecors] = useState(null)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState({ key: 'name', dir: 'asc' })
  const [wrapEdit, setWrapEdit] = useState(null)
  const [decorModal, setDecorModal] = useState(undefined) // undefined: хаалттай, null: шинэ, object: засах
  const [toDelete, setToDelete] = useState(null)

  useEffect(() => {
    let alive = true
    Promise.all([
      supabase.from('wrappings').select('*').order('price'),
      supabase.from('decorations').select('*').order('name'),
    ]).then(([w, d]) => {
      if (!alive) return
      const err = w.error ?? d.error
      if (err) {
        setError(err.message)
        return
      }
      setError('')
      setWrappings(w.data ?? [])
      setDecors(d.data ?? [])
    })
    return () => {
      alive = false
    }
  }, [version])

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const list = (decors ?? []).filter((d) => !needle || d.name.toLowerCase().includes(needle))
    const mul = sort.dir === 'asc' ? 1 : -1
    return list.sort((a, b) => {
      const av = a[sort.key] ?? ''
      const bv = b[sort.key] ?? ''
      if (typeof av === 'number') return (av - bv) * mul
      return String(av).localeCompare(String(bv)) * mul
    })
  }, [decors, q, sort])

  function toggleSort(key) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }))
  }

  function refresh() {
    setWrapEdit(null)
    setDecorModal(undefined)
    setToDelete(null)
    setVersion((v) => v + 1)
  }

  return (
    <AdminLayout>
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-stone-500">БАГЛААНЫ НЭМЭЛТ</p>
            <h1 className="mt-1 font-serif text-5xl font-semibold">Чимэглэл ба боолт</h1>
          </div>
          <button
            type="button"
            onClick={() => setDecorModal(null)}
            className="inline-flex items-center gap-2 rounded-full bg-brand px-6 py-3.5 text-sm font-semibold text-white shadow-sm"
          >
            <Plus size={18} /> Шинэ чимэглэл
          </button>
        </div>

        {error && (
          <p className="mt-6 rounded-2xl bg-red-50 px-5 py-3 text-sm text-red-700">
            Өгөгдөл уншиж чадсангүй: {error}
          </p>
        )}

        <h2 className="mt-10 font-serif text-3xl font-semibold">Боолт</h2>
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          {wrappings === null && !error && <p className="text-stone-500">Уншиж байна…</p>}
          {(wrappings ?? []).map((w) => (
            <div key={w.id} className="flex gap-4 rounded-3xl bg-white p-6 shadow-sm">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blush/50 text-brand">
                <Package size={22} strokeWidth={1.75} />
              </span>
              <div className="min-w-0 flex-1">
                <p className={'text-lg font-semibold ' + (w.is_active ? '' : 'text-stone-400')}>{w.name}</p>
                <p className="mt-1 text-sm text-stone-500">{w.description ?? '—'}</p>
                <p className="mt-4 text-2xl font-bold">{formatMNT(w.price)}</p>
              </div>
              <button
                type="button"
                onClick={() => setWrapEdit(w)}
                className="inline-flex h-10 items-center gap-2 self-start rounded-full border border-stone-300 bg-white px-4 text-sm font-semibold hover:bg-stone-50"
              >
                <Pencil size={15} /> Засах
              </button>
            </div>
          ))}
        </div>

        <h2 className="mt-12 font-serif text-3xl font-semibold">Чимэглэл</h2>
        <div className="mt-5 rounded-3xl bg-white shadow-sm">
          <div className="p-5">
            <label className="flex items-center gap-3 rounded-full border border-stone-300 px-5 py-3">
              <Search size={18} className="text-stone-500" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Чимэглэл хайх…"
                className="w-full bg-transparent text-sm outline-none"
              />
            </label>
          </div>

          <div className="overflow-x-auto border-t border-stone-100">
            <table className="w-full min-w-160 text-left text-sm">
              <thead>
                <tr className="text-xs text-stone-500">
                  <Th k="name" sort={sort} onSort={toggleSort}>
                    Нэр
                  </Th>
                  <Th k="price" sort={sort} onSort={toggleSort}>
                    Үнэ
                  </Th>
                  <Th k="type" sort={sort} onSort={toggleSort}>
                    Төрөл
                  </Th>
                  <Th k="stock_qty" sort={sort} onSort={toggleSort}>
                    Нөөц
                  </Th>
                  <th className="px-4 py-3 text-xs font-semibold tracking-widest">ТӨЛӨВ</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {rows.map((d) => (
                  <tr key={d.id} className="border-t border-stone-100 hover:bg-stone-50">
                    <td className="px-4 py-4 font-semibold">{d.name}</td>
                    <td className="whitespace-nowrap px-4 py-4">{formatMNT(d.price)}</td>
                    <td className="px-4 py-4 text-stone-600">{typeLabel(d.type)}</td>
                    <td className="px-4 py-4">{d.stock_qty}</td>
                    <td className="px-4 py-4">
                      <span
                        className={
                          'rounded-full px-3 py-1 text-xs font-semibold ' +
                          (d.is_active ? 'bg-green-100 text-green-800' : 'bg-stone-100 text-stone-500')
                        }
                      >
                        {d.is_active ? 'Идэвхтэй' : 'Идэвхгүй'}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setDecorModal(d)}
                          aria-label="Засах"
                          className="rounded-full p-2.5 hover:bg-stone-100"
                        >
                          <Pencil size={18} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setToDelete(d)}
                          aria-label="Устгах"
                          className="rounded-full p-2.5 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {decors && rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-stone-500">
                      Чимэглэл олдсонгүй.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="border-t border-stone-100 px-5 py-4 text-sm text-stone-500">{rows.length} мөр</p>
        </div>
      </div>

      {wrapEdit && (
        <WrappingForm key={wrapEdit.id} wrapping={wrapEdit} onClose={() => setWrapEdit(null)} onSaved={refresh} />
      )}
      {decorModal !== undefined && (
        <DecorForm
          key={decorModal?.id ?? 'new'}
          decor={decorModal}
          onClose={() => setDecorModal(undefined)}
          onSaved={refresh}
        />
      )}
      {toDelete && <DeleteDialog decor={toDelete} onClose={() => setToDelete(null)} onDone={refresh} />}
    </AdminLayout>
  )
}