import { useEffect, useState } from 'react'
import { Mail, Pencil, Plus, Ribbon, Search, Trash2, X } from 'lucide-react'
import AdminLayout from './AdminLayout'
import BouquetArt from '../../components/BouquetArt'
import { supabase } from '../../lib/supabaseClient'
import { formatMNT } from '../../lib/format'
import { ACCESSORIES } from '../../lib/bouquetDesign'

const input = 'w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-sm outline-none focus:border-brand'
const pill = 'rounded-full px-5 py-2.5 text-sm font-semibold '
const BUCKET = 'bouquets'

const toArt = (rows) =>
  rows.map(({ flower, qty }) => ({
    id: flower.id,
    color: flower.color,
    image: flower.bouquet_image_url || flower.image_url,
    qty,
  }))

function Preview({ image, rows, fancy, acc, wrapColor, ribbonColor }) {
  if (image) return <img src={image} alt="" className="h-full w-full object-cover" />
  return (
    <BouquetArt
      items={toArt(rows)}
      fancy={fancy}
      accessories={acc}
      hasCard={(acc?.card ?? 0) > 0}
      wrapColor={wrapColor || undefined}
      ribbonColor={ribbonColor || undefined}
      className="w-full bg-transparent"
    />
  )
}

function ColorSelect({ label, options, value, onChange }) {
  return (
    <label className="block">
      <span className="text-sm font-semibold">{label}</span>
      <div className="mt-2 flex items-center gap-3">
        <span className="h-10 w-10 shrink-0 rounded-full border border-stone-300" style={{ background: value }} />
        <select className={input} value={value} onChange={(e) => onChange(e.target.value)}>
          {options.map((c) => (
            <option key={c.id} value={c.hex}>{c.name}</option>
          ))}
        </select>
      </div>
    </label>
  )
}

function QtyRow({ name, hint, image, icon: Icon, value, max, onChange }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-stone-200 py-2">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-blush/30">
        {image ? <img src={image} alt="" className="h-full w-full object-contain p-1" /> : Icon && <Icon size={20} />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{name}</p>
        <p className="text-xs text-stone-500">{hint}</p>
      </div>
      <input
        type="number"
        min="0"
        max={max}
        className={input + ' !w-24'}
        value={value}
        onChange={(e) => onChange(Math.max(0, Math.min(max ?? 999, Math.floor(Number(e.target.value) || 0))))}
      />
    </div>
  )
}

function BouquetForm({ bouquet, flowers, wrappings, colors, onClose, onSaved }) {
  const [type, setType] = useState(bouquet?.isPhoto ? 'photo' : 'design')
  const [name, setName] = useState(bouquet?.name ?? '')
  const [description, setDescription] = useState(bouquet?.description ?? '')
  const [price, setPrice] = useState(bouquet ? String(bouquet.price) : '')
  const [active, setActive] = useState(bouquet?.is_active ?? true)
  const [stock, setStock] = useState(String(bouquet?.stock_qty ?? ''))
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(bouquet?.isPhoto ? bouquet.image_url : '')
  const [qtys, setQtys] = useState(() => Object.fromEntries((bouquet?.rows ?? []).map((r) => [r.flower.id, r.qty])))
  const [acc, setAcc] = useState(bouquet?.accessories ?? {})
  const [wrappingId, setWrappingId] = useState(bouquet?.wrapping_id ?? wrappings[0]?.id ?? '')
  const [wrapColor, setWrapColor] = useState(bouquet?.wrap_color ?? colors.wrap[0]?.hex ?? '')
  const [ribbonColor, setRibbonColor] = useState(bouquet?.ribbon_color ?? colors.ribbon[0]?.hex ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const isPhoto = type === 'photo'
  const rows = flowers.filter((f) => qtys[f.id] > 0).map((flower) => ({ flower, qty: qtys[flower.id] }))
  const wrapping = wrappings.find((w) => w.id === wrappingId)
  const fancy = wrapping?.name === 'Гоёлын боолт'
  const baseCost = rows.reduce((s, r) => s + r.flower.unit_price * r.qty, 0) + (wrapping?.price ?? 0)
  const accCost = ACCESSORIES.reduce((s, a) => s + a.price * (acc[a.id] ?? 0), 0)

  function pickFile(f) {
    if (!f) return
    if (f.size > 5 * 1024 * 1024) return setError('Зураг 5MB-аас бага байх ёстой.')
    setError('')
    setFile(f)
    setPreview(URL.createObjectURL(f))
  }

  async function save(e) {
    e.preventDefault()
    const total = Math.round(Number(price))
    if (!name.trim()) return setError('Нэрээ бичнэ үү.')
    if (!(total > 0)) return setError('Үнээ бичнэ үү.')
    if (isPhoto && !preview) return setError('Зургаа оруулна уу.')
    if (isPhoto && (stock === '' || !(Number(stock) >= 0))) return setError('Хэдэн ширхэг байгааг бичнэ үү.')
    if (!isPhoto && rows.length === 0) return setError('Дор хаяж нэг цэцэг сонгоно уу.')
    if (!isPhoto && total < baseCost) return setError(`Үнэ ${formatMNT(baseCost)}-өөс багагүй байх ёстой (цэцэг + боолт).`)

    setSaving(true)
    setError('')
    const fail = (msg) => {
      setError(msg)
      setSaving(false)
    }

    let imageUrl = isPhoto ? bouquet?.image_url : null
    if (isPhoto && file) {
      const path = `${crypto.randomUUID()}.${file.name.split('.').pop()}`
      const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, file)
      if (upErr) return fail('Зураг хуулж чадсангүй: ' + upErr.message)
      imageUrl = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
    }

    const payload = {
      name: name.trim(),
      description: description.trim(),
      is_active: active,
      stock_qty: isPhoto ? Math.floor(Number(stock)) : null,
      image_url: imageUrl,
      wrapping_id: isPhoto ? null : wrappingId || null,
      // Дэлгүүрийн үнэ = цэцэг + боолт + extra_price
      extra_price: isPhoto ? total : total - baseCost,
      accessories: isPhoto ? {} : Object.fromEntries(Object.entries(acc).filter(([, v]) => v > 0)),
      wrap_color: !isPhoto && fancy ? wrapColor || null : null,
      ribbon_color: !isPhoto && acc.ribbon > 0 ? ribbonColor || null : null,
    }

    const q = bouquet
      ? supabase.from('bouquets').update(payload).eq('id', bouquet.id)
      : supabase.from('bouquets').insert(payload)
    const { data, error: err } = await q.select('id')
    if (err || !data?.length) return fail(err?.message ?? 'Хадгалагдсангүй. Админ эрх эсвэл policy-г шалгана уу.')
    const id = data[0].id

    if (!isPhoto) {
      if (bouquet) {
        const { error: delErr } = await supabase.from('bouquet_items').delete().eq('bouquet_id', id)
        if (delErr) return fail(delErr.message)
      }
      const { error: itemErr } = await supabase
        .from('bouquet_items')
        .insert(rows.map((r) => ({ bouquet_id: id, flower_id: r.flower.id, qty: r.qty })))
      if (itemErr) {
        if (!bouquet) await supabase.from('bouquets').delete().eq('id', id)
        return fail(itemErr.message)
      }
    }
    onSaved()
  }

  const fields = (
    <>
      <input className={input} placeholder="Баглааны нэр *" value={name} onChange={(e) => setName(e.target.value)} />
      <input className={input} placeholder="Тайлбар" value={description} onChange={(e) => setDescription(e.target.value)} />
      <input className={input} type="number" min="0" placeholder="Үнэ (₮) *" value={price} onChange={(e) => setPrice(e.target.value)} />
      {isPhoto && (
        <input className={input} type="number" min="0" placeholder="Тоо ширхэг *" value={stock} onChange={(e) => setStock(e.target.value)} />
      )}
      {!isPhoto && (
        <p className="text-xs text-stone-500">
          Цэцэг, боолт, чимэглэлийн нийлбэр: {formatMNT(baseCost + accCost)}{' '}
          <button type="button" className="font-semibold text-brand" onClick={() => setPrice(String(baseCost + accCost))}>
            Үнэд авах
          </button>
        </p>
      )}
      <label className="flex items-center justify-between text-sm">
        Дэлгүүрт харуулах
        <input type="checkbox" className="h-5 w-5 accent-[#a84c63]" checked={active} onChange={(e) => setActive(e.target.checked)} />
      </label>
    </>
  )

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/50 p-4">
      <form onSubmit={save} className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-cream p-7">
        <div className="flex items-start justify-between">
          <h2 className="font-serif text-3xl font-semibold">{bouquet ? 'Баглаа засах' : 'Шинэ бэлэн баглаа'}</h2>
          <button type="button" onClick={onClose} aria-label="Хаах" className="rounded-full p-2 hover:bg-stone-200">
            <X size={20} />
          </button>
        </div>

        {!bouquet && (
          <div className="mt-4 inline-flex rounded-full bg-white p-1.5 shadow-sm">
            {[['photo', 'Зургаар оруулах'], ['design', 'Өөрөө зохиох']].map(([key, text]) => (
              <button
                key={key}
                type="button"
                onClick={() => setType(key)}
                className={pill + (type === key ? 'bg-ink text-white' : 'text-stone-600')}
              >
                {text}
              </button>
            ))}
          </div>
        )}

        <div className="mt-5 grid gap-7 md:grid-cols-2">
          <div className="space-y-4">
            <div className="flex aspect-square items-center justify-center overflow-hidden rounded-3xl bg-blush/30">
              {isPhoto && !preview ? (
                <p className="text-sm text-stone-500">Зургаа оруулна уу</p>
              ) : !isPhoto && rows.length === 0 ? (
                <p className="text-sm text-stone-500">Цэцгээ сонгоно уу</p>
              ) : (
                <Preview
                  image={isPhoto ? preview : ''}
                  rows={rows}
                  fancy={fancy}
                  acc={acc}
                  wrapColor={fancy ? wrapColor : ''}
                  ribbonColor={ribbonColor}
                />
              )}
            </div>
            {isPhoto && (
              <input type="file" accept="image/*" className={input} onChange={(e) => pickFile(e.target.files[0])} />
            )}
            {!isPhoto && fields}
          </div>

          {isPhoto && <div className="space-y-4">{fields}</div>}

          {!isPhoto && (
            <div className="space-y-5">
              <div>
                <h3 className="font-serif text-xl font-semibold">Цэцэг</h3>
                {flowers.map((f) => (
                  <QtyRow
                    key={f.id}
                    name={f.name}
                    image={f.image_url || f.bouquet_image_url}
                    hint={`${formatMNT(f.unit_price)} · Нөөц ${f.stock_qty}`}
                    value={qtys[f.id] ?? 0}
                    onChange={(v) => setQtys((q) => ({ ...q, [f.id]: v }))}
                  />
                ))}
              </div>
              <div>
                <h3 className="font-serif text-xl font-semibold">Чимэглэл</h3>
                {ACCESSORIES.map((a) => (
                  <QtyRow
                    key={a.id}
                    name={a.name}
                    image={a.image}
                    icon={a.id === 'ribbon' ? Ribbon : Mail}
                    hint={formatMNT(a.price)}
                    max={a.max}
                    value={acc[a.id] ?? 0}
                    onChange={(v) => setAcc((x) => ({ ...x, [a.id]: v }))}
                  />
                ))}
              </div>
              <label className="block">
                <span className="text-sm font-semibold">Боолт</span>
                <select className={input + ' mt-2'} value={wrappingId} onChange={(e) => setWrappingId(e.target.value)}>
                  {wrappings.map((w) => (
                    <option key={w.id} value={w.id}>{w.name} · {formatMNT(w.price)}</option>
                  ))}
                </select>
              </label>
              {fancy && <ColorSelect label="Боолтын өнгө" options={colors.wrap} value={wrapColor} onChange={setWrapColor} />}
              {acc.ribbon > 0 && <ColorSelect label="Туузны өнгө" options={colors.ribbon} value={ribbonColor} onChange={setRibbonColor} />}
            </div>
          )}
        </div>

        {error && <p className="mt-5 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose} className={pill + 'border border-stone-300 bg-white'}>Болих</button>
          <button type="submit" disabled={saving} className={pill + 'bg-brand text-white disabled:opacity-50'}>
            {saving ? 'Хадгалж байна…' : 'Хадгалах'}
          </button>
        </div>
      </form>
    </div>
  )
}

export default function AdminBouquets() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  const [q, setQ] = useState('')
  const [form, setForm] = useState(null) // null | 'new' | баглаа
  const [toDelete, setToDelete] = useState(null)

  useEffect(() => {
    let alive = true
    Promise.all([
      supabase.from('bouquets').select('*, bouquet_items ( qty, flowers (*) )').order('created_at'),
      supabase.from('flowers').select('*').eq('is_active', true).order('name'),
      supabase.from('wrappings').select('id, name, price').order('price'),
      supabase.from('colors').select('id, kind, name, hex').in('kind', ['wrap', 'ribbon']).order('sort_order'),
    ]).then(([b, f, w, c]) => {
      if (!alive) return
      const err = b.error ?? f.error ?? w.error ?? c.error
      if (err) return setError(err.message)
      const list = b.data.map((x) => {
        const rows = x.bouquet_items.filter((i) => i.flowers).map((i) => ({ flower: i.flowers, qty: i.qty }))
        const wrapping = w.data.find((y) => y.id === x.wrapping_id)
        const price =
          rows.reduce((s, r) => s + r.flower.unit_price * r.qty, 0) + (wrapping?.price ?? 0) + x.extra_price
        const isPhoto = !!x.image_url && rows.length === 0
        const available = isPhoto
          ? (x.stock_qty ?? 0)
          : rows.length
            ? Math.max(0, Math.min(...rows.map((r) => Math.floor((r.flower.stock_qty - r.flower.reserved_qty) / r.qty))))
            : 0
        return { ...x, rows, price, fancy: wrapping?.name === 'Гоёлын боолт', isPhoto, available }
      })
      setError('')
      setData({
        list,
        flowers: f.data,
        wrappings: w.data,
        colors: { wrap: c.data.filter((y) => y.kind === 'wrap'), ribbon: c.data.filter((y) => y.kind === 'ribbon') },
      })
    })
    return () => {
      alive = false
    }
  }, [version])

  const refresh = () => {
    setForm(null)
    setVersion((v) => v + 1)
  }

  async function remove() {
    const b = toDelete
    setToDelete(null)
    const items = b.rows.map((r) => ({ bouquet_id: b.id, flower_id: r.flower.id, qty: r.qty }))
    const { error: itemErr } = await supabase.from('bouquet_items').delete().eq('bouquet_id', b.id)
    if (itemErr) return setError(itemErr.message)
    const { data: gone, error: err } = await supabase.from('bouquets').delete().eq('id', b.id).select('id')
    if (err || !gone?.length) {
      if (items.length) await supabase.from('bouquet_items').insert(items)
      setError('Устгаж чадсангүй. Захиалга, сагсанд орсон баглаа бол «Дэлгүүрт харуулах»-ыг унтраана уу.')
      return
    }
    refresh()
  }

  const list = (data?.list ?? []).filter((b) => b.name.toLowerCase().includes(q.trim().toLowerCase()))

  return (
    <AdminLayout>
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-stone-500">ФЛОРИСТЫН СОНГОЛТ</p>
            <h1 className="mt-1 font-serif text-5xl font-semibold">Бэлэн баглаа</h1>
          </div>
          <button type="button" disabled={!data} onClick={() => setForm('new')} className={pill + 'flex items-center gap-2 bg-brand text-white disabled:opacity-50'}>
            <Plus size={18} /> Шинэ баглаа
          </button>
        </div>

        {error && <p className="mt-5 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

        <div className="mt-6 rounded-3xl bg-white p-5 shadow-sm">
          <label className="flex items-center gap-3 rounded-full border border-stone-300 px-5 py-3">
            <Search size={18} className="text-stone-500" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Баглаа хайх…" className="w-full text-sm outline-none" />
          </label>
          {!data && !error && <p className="py-10 text-center text-sm text-stone-500">Уншиж байна…</p>}
          {data && list.length === 0 && <p className="py-10 text-center text-sm text-stone-500">Баглаа олдсонгүй.</p>}
          {list.map((b) => (
            <div key={b.id} className="flex items-center gap-4 border-b border-stone-100 py-4">
              <div className="flex h-24 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-blush/30">
                <Preview
                  image={b.isPhoto ? b.image_url : ''}
                  rows={b.rows}
                  fancy={b.fancy}
                  acc={b.accessories}
                  wrapColor={b.wrap_color}
                  ribbonColor={b.ribbon_color}
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{b.name}</p>
                <p className="text-sm text-stone-500">{b.isPhoto ? 'Зурагтай' : 'Зохиосон'} · {b.description}</p>
              </div>
              <span className={'text-sm ' + (b.available > 0 ? 'text-stone-600' : 'font-semibold text-red-600')}>
                {b.available > 0 ? `${b.available} ширхэг` : 'Дууссан'}
              </span>
              <b className="text-sm">{formatMNT(b.price)}</b>
              <span className={'rounded-full px-3 py-1 text-xs font-semibold ' + (b.is_active ? 'bg-green-100 text-green-800' : 'bg-stone-200 text-stone-600')}>
                {b.is_active ? 'Идэвхтэй' : 'Нуусан'}
              </span>
              <button type="button" aria-label="Засах" onClick={() => setForm(b)} className="rounded-full p-2 hover:bg-stone-100">
                <Pencil size={18} />
              </button>
              <button type="button" aria-label="Устгах" onClick={() => setToDelete(b)} className="rounded-full p-2 text-red-600 hover:bg-red-50">
                <Trash2 size={18} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {form && (
        <BouquetForm
          bouquet={form === 'new' ? null : form}
          flowers={data.flowers}
          wrappings={data.wrappings}
          colors={data.colors}
          onClose={() => setForm(null)}
          onSaved={refresh}
        />
      )}

      {toDelete && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-7">
            <p className="font-semibold">«{toDelete.name}» баглааг устгах уу?</p>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setToDelete(null)} className={pill}>Болих</button>
              <button type="button" onClick={remove} className={pill + 'bg-red-600 text-white'}>Устгах</button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}