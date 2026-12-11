import { useEffect, useMemo, useState } from 'react'
import {
  ArrowDownUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Flower2,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import AdminLayout from './AdminLayout'
import { supabase } from '../../lib/supabaseClient'
import { formatMNT } from '../../lib/format'

const PAGE_SIZE = 10
const LOW_STOCK = 5
const MAX_IMAGE = 8 * 1024 * 1024

const HEIGHTS = [
  { value: 'low', label: 'Намхан' },
  { value: 'medium', label: 'Дунд' },
  { value: 'tall', label: 'Өндөр' },
]

const checkerStyle = {
  backgroundImage: 'conic-gradient(#eee 25%, #fff 0 50%, #eee 0 75%, #fff 0)',
  backgroundSize: '20px 20px',
}

const avail = (f) => Math.max(0, (Number(f.stock_qty) || 0) - (Number(f.reserved_qty) || 0))

async function uploadImage(bucket, file) {
  const ext = (file.name.split('.').pop() || 'png').toLowerCase()
  const path = `${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, file, { contentType: file.type, cacheControl: '31536000' })
  if (error) throw error
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl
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

function StockBadge({ flower }) {
  const n = avail(flower)
  if (n === 0)
    return <span className="rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white">Дууссан</span>
  if (n <= LOW_STOCK)
    return <span className="rounded-full bg-brand px-3 py-1 text-xs font-semibold text-white">Цөөхөн: {n}</span>
  return <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold text-stone-700">Үлдэгдэл: {n}</span>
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

const inputCls = 'w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-sm outline-none focus:border-brand'

function SelectBox({ value, onChange, children }) {
  return (
    <div className="relative">
      <select value={value} onChange={onChange} className={inputCls + ' appearance-none pr-11'}>
        {children}
      </select>
      <ChevronDown
        size={18}
        className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-stone-500"
      />
    </div>
  )
}

function ColorSelect({ value, onChange, options, hexByName }) {
  return (
    <div className="relative">
      <span
        className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full border border-stone-300"
        style={{ background: hexByName[value] ?? '#e7e5e4' }}
      />
      <select value={value} onChange={onChange} className={inputCls + ' appearance-none pl-11 pr-11'}>
        {options.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
      <ChevronDown
        size={18}
        className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-stone-500"
      />
    </div>
  )
}

// Зөвхөн харагдана: баглааны зургаас автоматаар үүснэ
function CatalogPreview({ preview }) {
  return (
    <div>
      <p className="text-sm font-semibold">Каталогийн зураг</p>
      <div className="mt-2 flex aspect-square items-center justify-center overflow-hidden rounded-3xl border-2 border-dashed border-stone-200 bg-linear-to-br from-white to-blush/50">
        {preview ? (
          <img src={preview} alt="" className="h-full w-full object-contain p-4" />
        ) : (
          <span className="px-6 text-center text-sm text-stone-400">Баглааны зургаас автоматаар үүснэ</span>
        )}
      </div>
    </div>
  )
}

function ImagePicker({ title, preview, onPick, busy }) {
  return (
    <div>
      <p className="text-sm font-semibold">{title}</p>
      <label
        className={
          'relative mt-2 flex aspect-square items-center justify-center overflow-hidden rounded-3xl border-2 border-dashed border-stone-300 ' +
          (busy ? 'cursor-wait' : 'cursor-pointer')
        }
        style={checkerStyle}
      >
        {preview ? (
          <img src={preview} alt="" className="h-full w-full object-contain p-2" />
        ) : (
          <span className="flex flex-col items-center gap-2 text-sm text-stone-500">
            <ImagePlus size={28} strokeWidth={1.5} />
            Зураг сонгох
          </span>
        )}
        {busy && (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white/85 px-6 text-center text-sm font-medium">
            <Loader2 size={26} className="animate-spin" />
            Арын дэвсгэрийг арилгаж байна…
            <span className="text-xs font-normal text-stone-500">Эхний удаа арай удаан байж магадгүй.</span>
          </span>
        )}
        <input type="file" accept="image/*" disabled={busy} className="hidden" onChange={onPick} />
      </label>
    </div>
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

/* ---------- Нэмэх / засах цонх ---------- */
function FlowerForm({ flower, categories, colors, onClose, onSaved }) {
  const [name, setName] = useState(flower?.name ?? '')
  const [categoryId, setCategoryId] = useState(flower?.category_id ?? categories[0]?.id ?? '')
  const [color, setColor] = useState(flower?.color ?? colors[0]?.name ?? '')
  const [price, setPrice] = useState(flower ? String(flower.unit_price) : '')
  const [stock, setStock] = useState(flower ? String(flower.stock_qty) : '0')
  const [height, setHeight] = useState(flower?.bouquet_height ?? 'medium')
  const [description, setDescription] = useState(flower?.description ?? '')
  const [care, setCare] = useState(flower?.care_tips ?? '')
  const [active, setActive] = useState(flower?.is_active ?? true)
  const [bqFile, setBqFile] = useState(null)
  const [bqPreview, setBqPreview] = useState(flower?.bouquet_image_url ?? '')
  const [processing, setProcessing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const names = colors.map((c) => c.name)
  const colorOptions = !color || names.includes(color) ? names : [color, ...names]
  const hexByName = Object.fromEntries(colors.map((c) => [c.name, c.hex]))
  // Шинэ зураг орвол каталогийн урьдчилан харалт мөн түүнийг харуулна
  const catalogPreview = bqFile ? bqPreview : (flower?.image_url ?? '')

  async function pick(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Зөвхөн зураг оруулна уу.')
      return
    }
    if (file.size > MAX_IMAGE) {
      setError('Зураг 8MB-аас бага байх ёстой.')
      return
    }
    setError('')
    setProcessing(true)
    try {
      const { removeBackground } = await import('@imgly/background-removal')
      const blob = await removeBackground(file, { output: { format: 'image/png' } })
      setBqFile(new File([blob], 'flower.png', { type: 'image/png' }))
      setBqPreview(URL.createObjectURL(blob))
    } catch (err) {
      setError('Арын дэвсгэрийг арилгаж чадсангүй: ' + (err?.message ?? 'тодорхойгүй алдаа'))
    } finally {
      setProcessing(false)
    }
  }

  async function submit(e) {
    e.preventDefault()
    const p = Number(price)
    const s = Number(stock)
    if (!name.trim()) return setError('Нэрээ бичнэ үү.')
    if (!Number.isInteger(p) || p <= 0) return setError('Үнэ нь 0-ээс их бүхэл тоо байх ёстой.')
    if (!Number.isInteger(s) || s < 0) return setError('Үлдэгдэл нь 0 эсвэл түүнээс их бүхэл тоо байх ёстой.')

    setSaving(true)
    setError('')
    try {
      const payload = {
        name: name.trim(),
        category_id: categoryId || null,
        color: color || null,
        unit_price: p,
        stock_qty: s,
        bouquet_height: height,
        description: description.trim() || null,
        care_tips: care.trim() || null,
        is_active: active,
      }
      if (bqFile) {
        // Нэг ил тод зураг: баглаа болон каталог хоёуланд
        const url = await uploadImage('bouquet-images', bqFile)
        payload.bouquet_image_url = url
        payload.image_url = url
      }

      const q = flower
        ? supabase.from('flowers').update(payload).eq('id', flower.id)
        : supabase.from('flowers').insert(payload)
      const { data, error: err } = await q.select('id')
      if (err) throw err
      if (!data?.length) throw new Error('Хадгалагдсангүй. Админ эрх эсвэл policy-г шалгана уу.')
      onSaved()
    } catch (err) {
      setError(err.message ?? 'Алдаа гарлаа.')
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4">
      <button type="button" aria-label="Хаах" className="absolute inset-0 bg-black/50" onClick={onClose} />
      <form
        onSubmit={submit}
        className="relative max-h-full w-full max-w-4xl overflow-y-auto rounded-3xl bg-cream p-6 shadow-xl sm:p-8"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Хаах"
          className="absolute right-5 top-5 rounded-full p-2 hover:bg-stone-100"
        >
          <X size={20} />
        </button>
        <h2 className="font-serif text-3xl font-semibold">{flower ? 'Цэцэг засах' : 'Шинэ цэцэг'}</h2>

        <div className="mt-6 grid gap-8 md:grid-cols-[1.4fr_1fr]">
          <div className="space-y-5">
            <Field label="Нэр" required>
              <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
            </Field>

            <div className="grid grid-cols-2 gap-4">
              <Field label="Ангилал">
                <SelectBox value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </SelectBox>
              </Field>
              <Field label="Өнгө">
                <ColorSelect
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  options={colorOptions}
                  hexByName={hexByName}
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Field label="Ширхэгийн үнэ (₮)" required>
                <input
                  className={inputCls}
                  inputMode="numeric"
                  value={price}
                  onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))}
                />
              </Field>
              <Field label="Үлдэгдэл" required>
                <input
                  className={inputCls}
                  inputMode="numeric"
                  value={stock}
                  onChange={(e) => setStock(e.target.value.replace(/\D/g, ''))}
                />
              </Field>
            </div>

            <Field label="Баглаанд байрлах өндөр">
              <SelectBox value={height} onChange={(e) => setHeight(e.target.value)}>
                {HEIGHTS.map((h) => (
                  <option key={h.value} value={h.value}>
                    {h.label}
                  </option>
                ))}
              </SelectBox>
            </Field>

            <Field label="Тайлбар">
              <textarea
                rows={3}
                className={inputCls}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Field>

            <Field label="Арчилгааны зөвлөмж">
              <input className={inputCls} value={care} onChange={(e) => setCare(e.target.value)} />
            </Field>

            <div className="flex items-center justify-between gap-4 rounded-2xl bg-blush/30 px-5 py-4">
              <div>
                <p className="text-sm font-semibold">Нүүр хуудсанд харуулах</p>
                <p className="text-xs text-stone-500">Идэвхгүй цэцэг худалдан авагчид харагдахгүй.</p>
              </div>
              <Toggle checked={active} onChange={setActive} />
            </div>
          </div>

          <div className="space-y-6">
            <CatalogPreview preview={catalogPreview} />
            <ImagePicker
              title="Баглааны ил тод зураг (PNG)"
              preview={bqPreview}
              onPick={pick}
              busy={processing}
            />
          </div>
        </div>

        {error && <p className="mt-6 rounded-2xl bg-red-50 px-5 py-3 text-sm text-red-700">{error}</p>}

        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-full px-6 py-3 text-sm font-semibold hover:bg-stone-100">
            Болих
          </button>
          <button
            type="submit"
            disabled={saving || processing}
            className="rounded-full bg-brand px-7 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? 'Хадгалж байна…' : 'Хадгалах'}
          </button>
        </div>
      </form>
    </div>
  )
}

/* ---------- Устгах цонх ---------- */
function DeleteDialog({ flower, onClose, onDone }) {
  const [busy, setBusy] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [error, setError] = useState('')

  async function remove() {
    setBusy(true)
    setError('')
    const { data, error: err } = await supabase.from('flowers').delete().eq('id', flower.id).select('id')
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
    const { error: err } = await supabase.from('flowers').update({ is_active: false }).eq('id', flower.id)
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
              «{flower.name}» захиалга эсвэл баглаанд ашиглагдсан тул устгаж болохгүй. Оронд нь идэвхгүй болговол
              худалдан авагчид харагдахгүй болно.
            </p>
          </>
        ) : (
          <>
            <h3 className="font-serif text-2xl font-semibold">Цэцэг устгах уу?</h3>
            <p className="mt-3 text-sm text-stone-600">«{flower.name}» бүр мөсөн устгагдана.</p>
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
export default function AdminFlowers() {
  const [flowers, setFlowers] = useState(null)
  const [categories, setCategories] = useState([])
  const [colors, setColors] = useState([])
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState({ key: 'name', dir: 'asc' })
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState(undefined) // undefined: хаалттай, null: шинэ, object: засах
  const [toDelete, setToDelete] = useState(null)

  useEffect(() => {
    let alive = true
    Promise.all([
      supabase.from('flowers').select('*').order('created_at', { ascending: false }),
      supabase.from('categories').select('id, name').order('sort_order'),
      supabase.from('colors').select('name, hex').eq('kind', 'flower').order('sort_order'),
    ]).then(([f, c, col]) => {
      if (!alive) return
      const err = f.error ?? c.error ?? col.error
      if (err) {
        setError(err.message)
        return
      }
      setError('')
      setFlowers(f.data ?? [])
      setCategories(c.data ?? [])
      setColors(col.data ?? [])
    })
    return () => {
      alive = false
    }
  }, [version])

  const catName = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c.name])), [categories])
  const colorHex = useMemo(() => Object.fromEntries(colors.map((c) => [c.name, c.hex])), [colors])

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const list = (flowers ?? []).filter((f) => !needle || f.name.toLowerCase().includes(needle))
    const mul = sort.dir === 'asc' ? 1 : -1
    const val = (f) => {
      if (sort.key === 'category') return catName[f.category_id] ?? ''
      if (sort.key === 'stock') return avail(f)
      return f[sort.key] ?? ''
    }
    return list.sort((a, b) => {
      const av = val(a)
      const bv = val(b)
      if (typeof av === 'number') return (av - bv) * mul
      return String(av).localeCompare(String(bv)) * mul
    })
  }, [flowers, q, sort, catName])

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const cur = Math.min(page, pages)
  const view = rows.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE)

  function toggleSort(key) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }))
  }

  function refresh() {
    setModal(undefined)
    setToDelete(null)
    setVersion((v) => v + 1)
  }

  return (
    <AdminLayout>
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-stone-500">КАТАЛОГ</p>
            <h1 className="mt-1 font-serif text-5xl font-semibold">Цэцэг</h1>
          </div>
          <button
            type="button"
            onClick={() => setModal(null)}
            className="inline-flex items-center gap-2 rounded-full bg-brand px-6 py-3.5 text-sm font-semibold text-white shadow-sm"
          >
            <Plus size={18} /> Шинэ цэцэг
          </button>
        </div>

        <div className="mt-8 rounded-3xl bg-white shadow-sm">
          <div className="p-5">
            <label className="flex items-center gap-3 rounded-full border border-stone-300 px-5 py-3">
              <Search size={18} className="text-stone-500" />
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value)
                  setPage(1)
                }}
                placeholder="Цэцэг хайх…"
                className="w-full bg-transparent text-sm outline-none"
              />
            </label>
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
                  <Th k="name" sort={sort} onSort={toggleSort}>
                    Цэцэг
                  </Th>
                  <Th k="category" sort={sort} onSort={toggleSort}>
                    Ангилал
                  </Th>
                  <th className="px-4 py-3 text-xs font-semibold tracking-widest">ӨНГӨ</th>
                  <Th k="unit_price" sort={sort} onSort={toggleSort}>
                    Үнэ
                  </Th>
                  <Th k="stock" sort={sort} onSort={toggleSort}>
                    Үлдэгдэл
                  </Th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {flowers === null && !error && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-stone-500">
                      Уншиж байна…
                    </td>
                  </tr>
                )}
                {view.map((f) => (
                  <tr key={f.id} className="border-t border-stone-100 hover:bg-stone-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-4">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blush/30">
                          {f.image_url ? (
                            <img src={f.image_url} alt="" className="h-full w-full object-contain" />
                          ) : (
                            <Flower2 size={20} className="text-stone-400" />
                          )}
                        </span>
                        <span className={'font-semibold ' + (f.is_active ? '' : 'text-stone-400')}>{f.name}</span>
                        {!f.is_active && (
                          <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs text-stone-500">
                            Идэвхгүй
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">{catName[f.category_id] ?? '—'}</td>
                    <td className="px-4 py-3">
                      {f.color ? (
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="h-4 w-4 rounded-full border border-stone-200"
                            style={{ background: colorHex[f.color] ?? '#e7e5e4' }}
                          />
                          {f.color}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">{formatMNT(f.unit_price)}</td>
                    <td className="px-4 py-3">
                      <StockBadge flower={f} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setModal(f)}
                          aria-label="Засах"
                          className="rounded-full p-2.5 hover:bg-stone-100"
                        >
                          <Pencil size={18} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setToDelete(f)}
                          aria-label="Устгах"
                          className="rounded-full p-2.5 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {flowers && view.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-stone-500">
                      Цэцэг олдсонгүй.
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

      {modal !== undefined && (
        <FlowerForm
          key={modal?.id ?? 'new'}
          flower={modal}
          categories={categories}
          colors={colors}
          onClose={() => setModal(undefined)}
          onSaved={refresh}
        />
      )}
      {toDelete && <DeleteDialog flower={toDelete} onClose={() => setToDelete(null)} onDone={refresh} />}
    </AdminLayout>
  )
}