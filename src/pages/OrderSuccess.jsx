import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CheckCircle2, Loader2 } from 'lucide-react'
import BouquetArt from '../components/BouquetArt'
import StepIndicator from '../components/StepIndicator'
import { supabase } from '../lib/supabaseClient'
import { formatMNT } from '../lib/format'

const WEEK = ['Ням', 'Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба']
const pad = (n) => String(n).padStart(2, '0')

// Монгол улс (UTC+8, зуны цагийн шилжилтгүй)
function formatSchedule(iso, fulfillment) {
  if (!iso) return '—'
  const d = new Date(new Date(iso).getTime() + 8 * 60 * 60 * 1000)
  const date = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} (${WEEK[d.getUTCDay()]})`
  const h = d.getUTCHours()
  const m = d.getUTCMinutes()
  if (fulfillment === 'delivery') return `${date} ${pad(h)}:${pad(m)}–${pad(h + 2)}:${pad(m)}`
  return `${date} ${pad(h)}:${pad(m)}`
}

export default function OrderSuccess() {
  const { id } = useParams()
  const [order, setOrder] = useState(null)
  const [arts, setArts] = useState([])
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    let alive = true
    async function load() {
      const { data: o, error } = await supabase.from('orders').select('*').eq('id', id).single()
      if (!alive) return
      if (error || !o) {
        setNotFound(true)
        setLoading(false)
        return
      }
      setOrder(o)

      const { data: items } = await supabase.from('order_items').select('*').eq('order_id', id)
      const list = items ?? []

      // Цэцгүүдийн зураг, өнгийг авна
      const ids = [
        ...new Set(list.flatMap((it) => (it.composition?.flowers ?? []).map((f) => f.flower_id).filter(Boolean))),
      ]
      let flowers = {}
      if (ids.length > 0) {
        const { data: fl } = await supabase.from('flowers').select('*').in('id', ids)
        flowers = Object.fromEntries((fl ?? []).map((f) => [f.id, f]))
      }

      // Зургаар оруулсан бэлэн баглааны зургийг авна
      const bouquetIds = [...new Set(list.map((it) => it.bouquet_id).filter(Boolean))]
      let photos = {}
      if (bouquetIds.length > 0) {
        const { data: bq } = await supabase
          .from('bouquets')
          .select('id, image_url, bouquet_items ( qty )')
          .in('id', bouquetIds)
        photos = Object.fromEntries(
          (bq ?? []).filter((b) => b.image_url && b.bouquet_items.length === 0).map((b) => [b.id, b.image_url])
        )
      }
      if (!alive) return

      setArts(
        list.map((it) => {
          const c = it.composition ?? {}
          return {
            key: it.id,
            name: it.name_snapshot,
            qty: it.qty,
            photo: photos[it.bouquet_id] ?? null,
            ready: it.item_type === 'ready_bouquet',
            items: (c.flowers ?? []).map((f) => {
              const fl = flowers[f.flower_id] ?? {}
              return {
                id: f.flower_id,
                color: fl.color,
                image: fl.bouquet_image_url || fl.image_url,
                qty: f.qty,
              }
            }),
            fancy: c.wrapping === 'fancy',
            wrapColor: c.wrapColor,
            ribbonColor: c.ribbonColor,
            accessories: c.accessories ?? {},
            hasCard: !!c.hasCard,
            positions: c.positions ?? {},
          }
        })
      )
      setLoading(false)
    }
    load()
    return () => {
      alive = false
    }
  }, [id])

  if (loading) {
    return (
      <div className="flex justify-center py-32">
        <Loader2 className="animate-spin text-stone-400" size={32} />
      </div>
    )
  }

  if (notFound) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-serif text-5xl font-semibold">Захиалга</h1>
        <p className="mt-6 rounded-3xl border border-dashed border-stone-300 p-12 text-stone-600">
          Захиалга олдсонгүй.
        </p>
        <Link to="/" className="mt-6 inline-block rounded-full bg-brand px-7 py-3.5 font-semibold text-white">
          Нүүр хуудас руу
        </Link>
      </div>
    )
  }

  // Флорист төлөв шилжүүлсний дараа ч (бэлтгэж байна, хүргэлтэнд гарсан…) төлөгдсөн хэвээр харагдана
  const paid = !!order.paid_at
  const shown = arts.slice(0, 4)

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex justify-end">
        <StepIndicator current={2} />
      </div>

      <div className="mt-6 grid gap-8 rounded-[2rem] bg-white p-8 shadow-sm md:grid-cols-[1.2fr_1fr] md:p-12">
        {/* Зүүн: мэдээлэл */}
        <div>
          <CheckCircle2 size={64} strokeWidth={1.5} className="text-green-700" />
          <h1 className="mt-6 font-serif text-5xl font-semibold">{paid ? 'Баярлалаа!' : 'Захиалга үүслээ'}</h1>
          <p className="mt-2 text-stone-600">
            {paid
              ? 'Таны төлбөр амжилттай. Флорист таны баглааг бэлтгэж эхэлнэ.'
              : 'Төлбөр баталгаажихыг хүлээж байна.'}
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <div className="rounded-3xl bg-stone-100 px-5 py-4">
              <p className="text-xs font-semibold tracking-widest text-stone-500">ЗАХИАЛГЫН ДУГААР</p>
              <p className="mt-1 font-semibold">{order.order_no}</p>
            </div>
            <div className="rounded-3xl bg-stone-100 px-5 py-4">
              <p className="text-xs font-semibold tracking-widest text-stone-500">
                {paid ? 'ТӨЛСӨН ДҮН' : 'ТӨЛӨХ ДҮН'}
              </p>
              <p className="mt-1 font-semibold">{formatMNT(order.total)}</p>
            </div>
          </div>

          <div className="mt-4 rounded-3xl bg-stone-100 px-5 py-4">
            <p className="text-xs font-semibold tracking-widest text-stone-500">
              {order.fulfillment === 'delivery' ? 'ХҮРГЭХ ЦАГ' : 'АВАХ ЦАГ'}
            </p>
            <p className="mt-1 font-serif text-2xl font-semibold">
              {formatSchedule(order.scheduled_at, order.fulfillment)}
            </p>
            {order.fulfillment === 'delivery' && order.address && (
              <p className="mt-1 text-sm text-stone-600">
                {order.district}, {order.address}
              </p>
            )}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              to="/profile"
              className="rounded-full bg-brand px-7 py-3.5 font-semibold text-white shadow-md hover:opacity-90"
            >
              Захиалгаа харах
            </Link>
            <span
              className={
                'inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ' +
                (paid ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800')
              }
            >
              <span className={'h-2 w-2 rounded-full ' + (paid ? 'bg-green-600' : 'bg-amber-500')} />
              {paid ? 'Төлөгдсөн' : 'Хүлээгдэж байна'}
            </span>
          </div>
        </div>

        {/* Баруун: захиалсан баглаа */}
        <div className="flex items-center justify-center rounded-3xl bg-blush/30 p-6">
          {shown.length === 0 ? (
            <p className="text-sm text-stone-500">Баглааны зураг олдсонгүй.</p>
          ) : (
            <div className={'grid w-full gap-4 ' + (shown.length > 1 ? 'grid-cols-2' : 'grid-cols-1')}>
              {shown.map((a) => (
                <div key={a.key} className="text-center">
                  <div className="mx-auto" style={{ maxWidth: shown.length > 1 ? 200 : 300 }}>
                    {a.photo ? (
                      <img src={a.photo} alt={a.name} className="aspect-4/5 w-full rounded-2xl object-cover" />
                    ) : (
                      <BouquetArt
                        items={a.items}
                        fancy={a.fancy}
                        wrapColor={a.wrapColor}
                        ribbonColor={a.ribbonColor}
                        accessories={a.accessories}
                        hasCard={a.hasCard}
                        positions={a.positions}
                        eucalyptus={a.ready ? 2 : 0}
                      />
                    )}
                  </div>
                  <p className="mt-2 truncate text-sm font-semibold">{a.name}</p>
                  {a.qty > 1 && <p className="text-xs text-stone-500">× {a.qty}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}