import { useEffect, useMemo, useState } from 'react'
import { ArrowDownUp, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import AdminLayout from './AdminLayout'
import { supabase } from '../../lib/supabaseClient'

const TABS = [
  { key: 'categories', label: 'Цэцгийн ангилал' },
  { key: 'flower', label: 'Цэцгийн өнгө' },
  { key: 'ribbon', label: 'Туузны өнгө' },
  { key: 'wrap', label: 'Боолтын өнгө' },
]

const inputCls = 'w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-sm outline-none focus:border-brand disabled:bg-stone-100 disabled:text-stone-500'

const MN = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'i', к: 'k',
  л: 'l', м: 'm', н: 'n', о: 'o', ө: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ү: 'u', ф: 'f',
  х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya',
}

function slugify(text) {
  return text
    .toLowerCase()
    .split('')
    .map((ch) => MN[ch] ?? ch)
    .join('')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// Нэр бичихэд өнгийг автоматаар таних толь
const NAMED_COLORS = {
  'цагаан': '#f5f5f5',
  'хар': '#1f1f1f',
  'улаан': '#d62839',
  'час улаан': '#dc143c',
  'хөх улаан': '#800020',
  'бургунди': '#800020',
  'ягаан': '#f06292',
  'цайвар ягаан': '#f8bbd0',
  'час ягаан': '#e91e8c',
  'нил ягаан': '#8e44ad',
  'нил': '#7e57c2',
  'лаванда': '#b497d6',
  'шар': '#f4d03f',
  'шаргал': '#f7e7a3',
  'улбар шар': '#f39c12',
  'персик': '#ffcba4',
  'шүр': '#ff7f50',
  'цэнхэр': '#3b82f6',
  'хөх': '#2563eb',
  'тэнгэр цэнхэр': '#87ceeb',
  'номин': '#0ea5e9',
  'ногоон': '#4c9a5a',
  'цайвар ногоон': '#a7d7a9',
  'хар ногоон': '#14532d',
  'маргад': '#50c878',
  'алтлаг': '#c9a24d',
  'алтан': '#d4af37',
  'мөнгөлөг': '#c0c0c0',
  'бор': '#8b5a2b',
  'саарал': '#9ca3af',
  'кремэн': '#f5ecd7',
  'шаргал бор': '#c8a27a',
}
const NAMED_KEYS = Object.keys(NAMED_COLORS).sort((a, b) => b.length - a.length)

function guessHex(name) {
  const t = name.trim().toLowerCase().replace(/\s+/g, ' ')
  if (!t) return null
  if (NAMED_COLORS[t]) return NAMED_COLORS[t]
  const inside = NAMED_KEYS.find((k) => t.includes(k))
  if (inside) return NAMED_COLORS[inside]
  if (t.length >= 2) {
    const start = NAMED_KEYS.slice().reverse().find((k) => k.startsWith(t))
    if (start) return NAMED_COLORS[start]
  }
  return null
}

// Тухайн өнгийг хэдэн цэцэг / чимэглэл ашиглаж байгааг тоолно (устгах, нэр солихын өмнөх шалгалт)
function countUsage(table, colorName) {
  return supabase.from(table).select('color', { count: 'exact', head: true }).eq('color', colorName)
}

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

function Field({ label, required, hint, children }) {
  return (
    <label className="block">
      <span className="text-sm font-semibold">
        {label} {required && <span className="text-brand">*</span>}
      </span>
      <div className="mt-2">{children}</div>
      {hint && <p className="mt-2 text-xs text-stone-500">{hint}</p>}
    </label>
  )
}

function ConfirmDialog({ title, text, confirmLabel, onClose, onConfirm, busy, error }) {
  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4">
      <button type="button" aria-label="Хаах" className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-3xl bg-white p-7 shadow-xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Хаах"
          className="absolute right-4 top-4 rounded-full p-2 hover:bg-stone-100"
        >
          <X size={18} />
        </button>
        <h3 className="pr-8 font-serif text-2xl font-semibold">{title}</h3>
        <p className="mt-3 text-sm text-stone-600">{text}</p>
        {error && <p className="mt-4 rounded-2xl bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-full px-5 py-2.5 text-sm font-semibold hover:bg-stone-100">
            {onConfirm ? 'Болих' : 'Ойлголоо'}
          </button>
          {onConfirm && (
            <button
              type="button"
              disabled={busy}
              onClick={onConfirm}
              className="rounded-full bg-red-600 px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy ? 'Түр хүлээнэ үү…' : confirmLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function SearchBox({ value, onChange, placeholder }) {
  return (
    <div className="p-5">
      <label className="flex items-center gap-3 rounded-full border border-stone-300 px-5 py-3">
        <Search size={18} className="text-stone-500" />
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full bg-transparent text-sm outline-none"
        />
      </label>
    </div>
  )
}

function RowActions({ onEdit, onDelete }) {
  return (
    <>
      <td className="px-4 py-4">
        <button type="button" onClick={onEdit} aria-label="Засах" className="rounded-full p-2.5 hover:bg-stone-100">
          <Pencil size={18} />
        </button>
      </td>
      <td className="px-4 py-4">
        <button
          type="button"
          onClick={onDelete}
          aria-label="Устгах"
          className="rounded-full p-2.5 text-red-600 hover:bg-red-50"
        >
          <Trash2 size={18} />
        </button>
      </td>
    </>
  )
}

function sortRows(list, sort, getVal) {
  const mul = sort.dir === 'asc' ? 1 : -1
  return [...list].sort((a, b) => {
    const av = getVal(a, sort.key)
    const bv = getVal(b, sort.key)
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * mul
    return String(av ?? '').localeCompare(String(bv ?? '')) * mul
  })
}

/* =====================  1. Цэцгийн ангилал  ===================== */
function CategoryPanel({ category, nextOrder, onSaved, onCancel }) {
  const [name, setName] = useState(category?.name ?? '')
  const [slug, setSlug] = useState('')
  const [touched, setTouched] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const shownSlug = category ? category.slug : touched ? slug : slugify(name)

  async function submit(e) {
    e.preventDefault()
    if (!name.trim()) return setError('Нэрээ бичнэ үү.')
    if (!shownSlug) return setError('Slug бичнэ үү (латин үсэг, тоо, зураас).')

    setSaving(true)
    setError('')
    const q = category
      ? supabase.from('categories').update({ name: name.trim() }).eq('id', category.id)
      : supabase.from('categories').insert({ name: name.trim(), slug: shownSlug, sort_order: nextOrder })
    const { data, error: err } = await q.select('id')
    if (err || !data?.length) {
      setError(
        err?.code === '23505'
          ? 'Ийм нэр эсвэл slug-тай ангилал аль хэдийн байна.'
          : (err?.message ?? 'Хадгалагдсангүй. Админ эрх эсвэл policy-г шалгана уу.')
      )
      setSaving(false)
      return
    }
    onSaved()
  }

  return (
    <form onSubmit={submit} className="self-start rounded-3xl bg-white p-6 shadow-sm">
      <h2 className="font-serif text-2xl font-semibold">{category ? 'Ангилал засах' : 'Шинэ ангилал'}</h2>
      <div className="mt-5 space-y-5">
        <Field label="Нэр" required>
          <input
            className={inputCls}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Жишээ: Том толгойт"
          />
        </Field>
        <Field
          label="Slug"
          hint={
            category
              ? 'Slug-ийг өөрчлөхгүй (сайтын холбоос, шүүлтүүр үүгээр ажилладаг).'
              : 'Нэрээс автоматаар үүснэ. Латин үсэг, тоо, зураас.'
          }
        >
          <input
            className={inputCls}
            value={shownSlug}
            disabled={!!category}
            onChange={(e) => {
              setTouched(true)
              setSlug(slugify(e.target.value))
            }}
          />
        </Field>
      </div>
      {error && <p className="mt-5 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <div className="mt-6 flex gap-3">
        {category && (
          <button type="button" onClick={onCancel} className="rounded-full px-6 py-3.5 text-sm font-semibold hover:bg-stone-100">
            Болих
          </button>
        )}
        <button
          type="submit"
          disabled={saving}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-brand px-6 py-3.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          {category ? 'Хадгалах' : (<><Plus size={18} /> Нэмэх</>)}
        </button>
      </div>
    </form>
  )
}

function CategoriesTab() {
  const [cats, setCats] = useState(null)
  const [counts, setCounts] = useState({})
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState({ key: 'sort_order', dir: 'asc' })
  const [editing, setEditing] = useState(null)
  const [toDelete, setToDelete] = useState(null)
  const [delBusy, setDelBusy] = useState(false)
  const [delError, setDelError] = useState('')

  useEffect(() => {
    let alive = true
    Promise.all([
      supabase.from('categories').select('*').order('sort_order'),
      supabase.from('flowers').select('category_id'),
    ]).then(([c, f]) => {
      if (!alive) return
      const err = c.error ?? f.error
      if (err) {
        setError(err.message)
        return
      }
      const map = {}
      for (const row of f.data ?? []) if (row.category_id) map[row.category_id] = (map[row.category_id] ?? 0) + 1
      setError('')
      setCounts(map)
      setCats(c.data ?? [])
    })
    return () => {
      alive = false
    }
  }, [version])

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const list = (cats ?? []).filter(
      (c) => !needle || c.name.toLowerCase().includes(needle) || c.slug.toLowerCase().includes(needle)
    )
    return sortRows(list, sort, (c, k) => (k === 'count' ? (counts[c.id] ?? 0) : c[k]))
  }, [cats, q, sort, counts])

  const nextOrder = Math.max(0, ...(cats ?? []).map((c) => c.sort_order)) + 1

  function toggleSort(key) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }))
  }
  function refresh() {
    setEditing(null)
    setToDelete(null)
    setVersion((v) => v + 1)
  }

  async function remove() {
    setDelBusy(true)
    setDelError('')
    const { data, error: err } = await supabase.from('categories').delete().eq('id', toDelete.id).select('id')
    setDelBusy(false)
    if (err) {
      setDelError(err.code === '23503' ? 'Энэ ангиллыг ашиглаж байгаа тул устгах боломжгүй.' : err.message)
      return
    }
    if (!data?.length) {
      setDelError('Устгагдсангүй. Админ эрх эсвэл policy-г шалгана уу.')
      return
    }
    refresh()
  }

  const used = toDelete ? (counts[toDelete.id] ?? 0) : 0

  return (
    <>
      <div className="grid gap-6 xl:grid-cols-[1.7fr_1fr]">
        <div className="self-start rounded-3xl bg-white shadow-sm">
          <SearchBox value={q} onChange={setQ} placeholder="Ангилал хайх…" />
          {error && (
            <p className="mx-5 mb-4 rounded-2xl bg-red-50 px-5 py-3 text-sm text-red-700">
              Өгөгдөл уншиж чадсангүй: {error}
            </p>
          )}
          <div className="overflow-x-auto border-t border-stone-100">
            <table className="w-full min-w-120 text-left text-sm">
              <thead>
                <tr className="text-xs text-stone-500">
                  <Th k="name" sort={sort} onSort={toggleSort}>Нэр</Th>
                  <Th k="slug" sort={sort} onSort={toggleSort}>Slug</Th>
                  <Th k="count" sort={sort} onSort={toggleSort}>Цэцгийн тоо</Th>
                  <th className="px-4 py-3 text-xs font-semibold tracking-widest">ЗАСАХ</th>
                  <th className="px-4 py-3 text-xs font-semibold tracking-widest">УСТГАХ</th>
                </tr>
              </thead>
              <tbody>
                {cats === null && !error && (
                  <tr><td colSpan={5} className="py-10 text-center text-stone-500">Уншиж байна…</td></tr>
                )}
                {rows.map((c) => (
                  <tr key={c.id} className="border-t border-stone-100 hover:bg-stone-50">
                    <td className="px-4 py-4 font-semibold">{c.name}</td>
                    <td className="px-4 py-4">
                      <code className="rounded-lg bg-stone-100 px-2 py-1 text-xs">{c.slug}</code>
                    </td>
                    <td className="px-4 py-4">{counts[c.id] ?? 0}</td>
                    <RowActions
                      onEdit={() => setEditing(c)}
                      onDelete={() => {
                        setDelError('')
                        setToDelete(c)
                      }}
                    />
                  </tr>
                ))}
                {cats && rows.length === 0 && (
                  <tr><td colSpan={5} className="py-10 text-center text-stone-500">Ангилал олдсонгүй.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="border-t border-stone-100 px-5 py-4 text-sm text-stone-500">{rows.length} мөр</p>
        </div>

        <CategoryPanel
          key={editing?.id ?? 'new'}
          category={editing}
          nextOrder={nextOrder}
          onSaved={refresh}
          onCancel={() => setEditing(null)}
        />
      </div>

      {toDelete && used > 0 && (
        <ConfirmDialog
          title="Устгах боломжгүй"
          text={`«${toDelete.name}» ангилалд ${used} цэцэг байна. Эхлээд тэдгээрийг өөр ангилалд шилжүүлнэ үү.`}
          onClose={() => setToDelete(null)}
        />
      )}
      {toDelete && used === 0 && (
        <ConfirmDialog
          title="Ангилал устгах уу?"
          text={`«${toDelete.name}» бүр мөсөн устгагдана.`}
          confirmLabel="Устгах"
          onClose={() => setToDelete(null)}
          onConfirm={remove}
          busy={delBusy}
          error={delError}
        />
      )}
    </>
  )
}

/* =====================  2. Өнгө (цэцэг / тууз / боолт)  ===================== */
function ColorPanel({ kind, color, nextOrder, onSaved, onCancel }) {
  const [name, setName] = useState(color?.name ?? '')
  const [hex, setHex] = useState(color?.hex ?? '#f06292')
  const [hexTouched, setHexTouched] = useState(!!color)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function onName(value) {
    setName(value)
    if (!hexTouched) {
      const g = guessHex(value)
      if (g) setHex(g)
    }
  }

  function onHex(value) {
    setHexTouched(true)
    setHex(value)
  }

  function fail(message) {
    setError(message)
    setSaving(false)
  }

  async function submit(e) {
    e.preventDefault()
    const h = hex.trim()
    if (!name.trim()) return setError('Нэрээ бичнэ үү.')
    if (!/^#[0-9a-fA-F]{6}$/.test(h)) return setError('Өнгөний код #rrggbb хэлбэртэй байх ёстой.')

    setSaving(true)
    setError('')
    const payload = { kind, name: name.trim(), hex: h.toLowerCase() }
    const renamed = color && color.name !== payload.name

    // Тууз, боолт нэг хүснэгтийг (decorations) хуваалцдаг тул ашиглагдаж буй нэрийг солихгүй
    if (renamed && kind !== 'flower') {
      const { count, error: countErr } = await countUsage('decorations', color.name)
      if (countErr) return fail(countErr.message)
      if (count > 0) return fail('Энэ нэрийг чимэглэл ашиглаж байгаа тул солих боломжгүй. Өнгөний кодыг өөрчилж болно.')
    }

    const q = color
      ? supabase.from('colors').update(payload).eq('id', color.id)
      : supabase.from('colors').insert({ ...payload, sort_order: nextOrder })
    const { data, error: err } = await q.select('id')
    if (err || !data?.length) {
      return fail(
        err?.code === '23505'
          ? 'Ийм нэртэй өнгө аль хэдийн байна.'
          : (err?.message ?? 'Хадгалагдсангүй. Админ эрх эсвэл policy-г шалгана уу.')
      )
    }

    // Цэцгийн өнгөний нэрийг өөрчилсөн бол ашиглаж буй цэцгүүдэд хамт шинэчилнэ
    if (renamed && kind === 'flower') {
      const { error: e2 } = await supabase.from('flowers').update({ color: payload.name }).eq('color', color.name)
      if (e2) return fail('Өнгө хадгалагдсан ч цэцгүүдийн өнгөний нэрийг шинэчилж чадсангүй: ' + e2.message)
    }
    onSaved()
  }

  const validHex = /^#[0-9a-fA-F]{6}$/.test(hex)

  return (
    <form onSubmit={submit} className="self-start rounded-3xl bg-white p-6 shadow-sm">
      <h2 className="font-serif text-2xl font-semibold">{color ? 'Өнгө засах' : 'Шинэ өнгө'}</h2>
      <div className="mt-5 space-y-5">
        <Field label="Нэр" required>
          <input
            className={inputCls}
            value={name}
            onChange={(e) => onName(e.target.value)}
            placeholder="Жишээ: Ягаан"
          />
        </Field>
        <Field
          label="Өнгө"
          hint="Нэр бичихэд өнгө автоматаар сонгогдоно. Дугуйг дарж өөр өнгө сонгох, эсвэл кодыг шууд бичиж болно."
        >
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={validHex ? hex : '#cccccc'}
              onChange={(e) => onHex(e.target.value)}
              className="h-12 w-14 shrink-0 cursor-pointer rounded-2xl border border-stone-300 bg-white p-1"
            />
            <input className={inputCls} value={hex} onChange={(e) => onHex(e.target.value)} />
          </div>
        </Field>
      </div>
      {error && <p className="mt-5 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <div className="mt-6 flex gap-3">
        {color && (
          <button type="button" onClick={onCancel} className="rounded-full px-6 py-3.5 text-sm font-semibold hover:bg-stone-100">
            Болих
          </button>
        )}
        <button
          type="submit"
          disabled={saving}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-brand px-6 py-3.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          {color ? 'Хадгалах' : (<><Plus size={18} /> Нэмэх</>)}
        </button>
      </div>
    </form>
  )
}

function ColorsTab({ kind }) {
  const table = kind === 'flower' ? 'flowers' : 'decorations'
  const unit = kind === 'flower' ? 'цэцэг' : 'чимэглэл'

  const [colors, setColors] = useState(null)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState({ key: 'sort_order', dir: 'asc' })
  const [editing, setEditing] = useState(null)
  const [toDelete, setToDelete] = useState(null)
  const [delBusy, setDelBusy] = useState(false)
  const [delError, setDelError] = useState('')

  useEffect(() => {
    let alive = true
    supabase
      .from('colors')
      .select('*')
      .eq('kind', kind)
      .order('sort_order')
      .then(({ data, error: err }) => {
        if (!alive) return
        if (err) {
          setError(err.message)
          return
        }
        setError('')
        setColors(data ?? [])
      })
    return () => {
      alive = false
    }
  }, [version, kind])

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const list = (colors ?? []).filter((c) => !needle || c.name.toLowerCase().includes(needle))
    return sortRows(list, sort, (c, k) => c[k])
  }, [colors, q, sort])

  const nextOrder = Math.max(0, ...(colors ?? []).map((c) => c.sort_order)) + 1

  function toggleSort(key) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }))
  }
  function refresh() {
    setEditing(null)
    setToDelete(null)
    setVersion((v) => v + 1)
  }

  async function askDelete(color) {
    setDelError('')
    const { count, error: err } = await countUsage(table, color.name)
    if (err) {
      setError(err.message)
      return
    }
    setToDelete({ ...color, used: count ?? 0 })
  }

  async function remove() {
    setDelBusy(true)
    setDelError('')
    const { data, error: err } = await supabase.from('colors').delete().eq('id', toDelete.id).select('id')
    setDelBusy(false)
    if (err) {
      setDelError(err.message)
      return
    }
    if (!data?.length) {
      setDelError('Устгагдсангүй. Админ эрх эсвэл policy-г шалгана уу.')
      return
    }
    refresh()
  }

  return (
    <>
      <div className="grid gap-6 xl:grid-cols-[1.7fr_1fr]">
        <div className="self-start rounded-3xl bg-white shadow-sm">
          <SearchBox value={q} onChange={setQ} placeholder="Өнгө хайх…" />
          {error && (
            <p className="mx-5 mb-4 rounded-2xl bg-red-50 px-5 py-3 text-sm text-red-700">
              Өгөгдөл уншиж чадсангүй: {error}
            </p>
          )}
          <div className="overflow-x-auto border-t border-stone-100">
            <table className="w-full min-w-120 text-left text-sm">
              <thead>
                <tr className="text-xs text-stone-500">
                  <Th k="name" sort={sort} onSort={toggleSort}>Өнгө</Th>
                  <Th k="hex" sort={sort} onSort={toggleSort}>Код</Th>
                  <th className="px-4 py-3 text-xs font-semibold tracking-widest">ЗАСАХ</th>
                  <th className="px-4 py-3 text-xs font-semibold tracking-widest">УСТГАХ</th>
                </tr>
              </thead>
              <tbody>
                {colors === null && !error && (
                  <tr><td colSpan={4} className="py-10 text-center text-stone-500">Уншиж байна…</td></tr>
                )}
                {rows.map((c) => (
                  <tr key={c.id} className="border-t border-stone-100 hover:bg-stone-50">
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <span
                          className="h-8 w-8 shrink-0 rounded-full border border-stone-200"
                          style={{ background: c.hex }}
                        />
                        <span className="font-semibold">{c.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <code className="rounded-lg bg-stone-100 px-2 py-1 text-xs">{c.hex}</code>
                    </td>
                    <RowActions onEdit={() => setEditing(c)} onDelete={() => askDelete(c)} />
                  </tr>
                ))}
                {colors && rows.length === 0 && (
                  <tr><td colSpan={4} className="py-10 text-center text-stone-500">Өнгө олдсонгүй.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="border-t border-stone-100 px-5 py-4 text-sm text-stone-500">{rows.length} мөр</p>
        </div>

        <ColorPanel
          key={(editing?.id ?? 'new') + kind}
          kind={kind}
          color={editing}
          nextOrder={nextOrder}
          onSaved={refresh}
          onCancel={() => setEditing(null)}
        />
      </div>

      {toDelete && toDelete.used > 0 && (
        <ConfirmDialog
          title="Устгах боломжгүй"
          text={`«${toDelete.name}» өнгийг ${toDelete.used} ${unit} ашиглаж байна. Эхлээд тэдгээрийн өнгийг солино уу.`}
          onClose={() => setToDelete(null)}
        />
      )}
      {toDelete && toDelete.used === 0 && (
        <ConfirmDialog
          title="Өнгө устгах уу?"
          text={`«${toDelete.name}» бүр мөсөн устгагдана.`}
          confirmLabel="Устгах"
          onClose={() => setToDelete(null)}
          onConfirm={remove}
          busy={delBusy}
          error={delError}
        />
      )}
    </>
  )
}

/* ---------- Хуудас ---------- */
export default function AdminCategories() {
  const [tab, setTab] = useState('categories')

  return (
    <AdminLayout>
      <div className="mx-auto max-w-7xl">
        <p className="text-xs font-semibold tracking-[0.2em] text-stone-500">КАТАЛОГ</p>
        <h1 className="mt-1 font-serif text-5xl font-semibold">Ангилал</h1>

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

        <div className="mt-6">
          {tab === 'categories' ? <CategoriesTab key="categories" /> : <ColorsTab key={tab} kind={tab} />}
        </div>
      </div>
    </AdminLayout>
  )
}