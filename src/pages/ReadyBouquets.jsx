import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import ReadyBouquetCard from '../components/ReadyBouquetCard'
import ReadyBouquetModal from '../components/ReadyBouquetModal'
import { fetchReadyBouquets } from '../services/bouquets'
import { useBouquet } from '../context/BouquetContext'
import { DEFAULT_WRAP_COLOR, RIBBON_COLORS } from '../lib/bouquetDesign'

const DESIGN_KEY = 'bouquet_design_v1'

// DB-ийн accessories (true / тоо) -> { id: тоо }
function normalizeAcc(raw) {
  const acc = { eucalyptus: 2 } // бэлэн баглааны зурагт үргэлж 2 эвкалипт гардаг
  for (const [k, v] of Object.entries(raw ?? {})) {
    const n = v === true ? 1 : Number(v) || 0
    if (n > 0) acc[k] = n
    else delete acc[k]
  }
  return acc
}

// Хэвтээ гүйдэг нэг эгнээ
function Row({ title, hint, bouquets, onOpen }) {
  const ref = useRef(null)
  if (bouquets.length === 0) return null

  const scroll = (dir) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: 'smooth' })
  const arrow = 'flex h-10 w-10 items-center justify-center rounded-full border border-stone-200 bg-white hover:bg-stone-100'

  return (
    <section>
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-semibold">{title}</h2>
          <p className="text-sm text-stone-600">{hint}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" aria-label="Өмнөх" onClick={() => scroll(-1)} className={arrow}>
            <ChevronLeft size={18} />
          </button>
          <button type="button" aria-label="Дараах" onClick={() => scroll(1)} className={arrow}>
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      <div ref={ref} className="mt-4 flex snap-x gap-4 overflow-x-auto pb-4">
        {bouquets.map((b) => (
          <div key={b.id} className="w-44 shrink-0 snap-start md:w-56">
            <ReadyBouquetCard bouquet={b} onOpen={onOpen} />
          </div>
        ))}
      </div>
    </section>
  )
}

export default function ReadyBouquets() {
  const bouquet = useBouquet()
  const navigate = useNavigate()
  const [reload, setReload] = useState(0)
  const [result, setResult] = useState({ key: null, rows: [], error: null })
  const [selected, setSelected] = useState(null)

  const loading = result.key !== reload

  useEffect(() => {
    let cancelled = false
    fetchReadyBouquets().then((r) => {
      if (!cancelled) setResult({ key: reload, ...r })
    })
    return () => {
      cancelled = true
    }
  }, [reload])

  function handleEdit(b) {
    // 1) Цэцгүүдийг бүхэлд нь солино
    bouquet.replaceAll(b.items.map((i) => ({ ...i.flower, qty: i.qty })))

    // 2) Дизайныг (чимэглэл, боолт) бэлэн баглааныхаар солж, хуучин байрлалыг цэвэрлэнэ
    try {
      localStorage.setItem(
        DESIGN_KEY,
        JSON.stringify({
          acc: normalizeAcc(b.accessories),
          wrappingId: b.wrapping?.name === 'Гоёлын боолт' ? 'fancy' : 'simple',
          wrapColor: b.wrap_color || DEFAULT_WRAP_COLOR,
          ribbonColor: b.ribbon_color || RIBBON_COLORS[0],
          positions: {},
        })
      )
    } catch {
      /* үл тоомсорлоно */
    }

    setSelected(null)
    navigate('/#my-bouquet')
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-14">
      <div>
        <p className="text-xs font-semibold tracking-widest text-stone-500">ФЛОРИСТЫН СОНГОЛТ</p>
        <h1 className="font-serif text-5xl font-semibold">Бэлэн баглаа</h1>
      </div>

      <div className="mt-8">
        {result.error ? (
          <div className="rounded-2xl bg-red-50 p-6 text-center text-red-700">
            <p>Бэлэн баглааг ачаалж чадсангүй.</p>
            <button className="mt-3 rounded-full border border-red-300 px-5 py-2 font-semibold" onClick={() => setReload((n) => n + 1)}>
              Дахин оролдох
            </button>
          </div>
        ) : loading ? (
          <div className="flex gap-4 overflow-hidden">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="aspect-[2/3] w-44 shrink-0 animate-pulse rounded-xl bg-stone-200 md:w-56" />
            ))}
          </div>
        ) : result.rows.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-stone-300 p-10 text-center text-stone-600">
            Одоогоор бэлэн баглаа байхгүй байна.
          </p>
        ) : (
          <div className="space-y-10">
            <Row
              title="Өөрчлөх боломжтой"
              hint="Цэцэг, боолт, чимэглэлийг нь өөрийнхөөрөө засаж захиална"
              bouquets={result.rows.filter((b) => !b.isPhoto)}
              onOpen={setSelected}
            />
            <Row
              title="Бэлэн хэлбэрээр"
              hint="Зураг дээрх хэлбэрээрээ, өөрчлөлтгүй зарагдана"
              bouquets={result.rows.filter((b) => b.isPhoto)}
              onOpen={setSelected}
            />
          </div>
        )}
      </div>

      {selected && (
        <ReadyBouquetModal bouquet={selected} onClose={() => setSelected(null)} onEdit={handleEdit} />
      )}
    </div>
  )
}