import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { FlaskConical, Loader2, Smartphone, Timer } from 'lucide-react'
import StepIndicator from '../components/StepIndicator'
import { supabase } from '../lib/supabaseClient'
import { createInvoice, checkInvoice } from '../lib/botxon'
import { sandboxPay as sandboxRpc } from '../services/orders'
import { formatMNT } from '../lib/format'

const HOLD_MINUTES = 15
const BANKS_PREVIEW = 6
// Банкны хэсгийг бүр мөсөн нуух бол false болгоно
const SHOW_BANKS = true
const pad = (n) => String(n).padStart(2, '0')

// React StrictMode-д нэхэмжлэлийг давхар үүсгэхээс сэргийлнэ
const pendingInvoices = new Map()
function getInvoice(orderId) {
  let p = pendingInvoices.get(orderId)
  if (!p) {
    p = createInvoice(orderId).catch((e) => {
      pendingInvoices.delete(orderId)
      throw e
    })
    pendingInvoices.set(orderId, p)
  }
  return p
}

// Банкны лого: QPay-ийн өгсөн холбоосыг ашиглана, ачаалагдахгүй бол нэрийн эхний үсгийг харуулна
function BankLogo({ bank }) {
  const [failed, setFailed] = useState(false)
  if (!bank.logo || failed) {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-sm font-bold text-stone-500">
        {bank.name?.[0]?.toUpperCase() ?? '?'}
      </span>
    )
  }
  return (
    <img
      src={bank.logo}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-9 w-9 shrink-0 rounded-xl object-contain"
    />
  )
}

export default function Payment() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [order, setOrder] = useState(null)
  const [invoice, setInvoice] = useState(null)
  const [state, setState] = useState('loading') // loading | ready | expired | error | notfound
  const [error, setError] = useState('')
  const [left, setLeft] = useState(null)
  const [showAllBanks, setShowAllBanks] = useState(false)
  const checking = useRef(false)

  // 1. Захиалгыг уншиж, нэхэмжлэл үүсгэнэ
  useEffect(() => {
    let alive = true
    async function init() {
      const { data, error: e } = await supabase.from('orders').select('*').eq('id', id).single()
      if (!alive) return
      if (e || !data) {
        setState('notfound')
        return
      }
      if (data.status === 'paid') {
        navigate(`/orders/${id}/success`, { replace: true })
        return
      }
      setOrder(data)
      try {
        const inv = await getInvoice(id)
        if (!alive) return
        setInvoice(inv)
        setState('ready')
      } catch {
        if (!alive) return
        setError('Нэхэмжлэл үүсгэж чадсангүй. Түр хүлээгээд дахин оролдоно уу.')
        setState('error')
      }
    }
    init()
    return () => {
      alive = false
    }
  }, [id, navigate])

  // 2. 15 минутын тоолуур
  useEffect(() => {
    if (!order || state !== 'ready') return
    const expiresAt = order.expires_at
      ? new Date(order.expires_at).getTime()
      : new Date(order.created_at).getTime() + HOLD_MINUTES * 60 * 1000
    const tick = () => {
      const s = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000))
      setLeft(s)
      if (s === 0) setState('expired')
    }
    const first = setTimeout(tick, 0)
    const t = setInterval(tick, 1000)
    return () => {
      clearTimeout(first)
      clearInterval(t)
    }
  }, [order, state])

  // 3. Төлбөр орсныг 3 секунд тутам шалгана (webhook алдагдсан үед нөөц арга)
  useEffect(() => {
    if (state !== 'ready') return
    const t = setInterval(async () => {
      if (checking.current) return
      checking.current = true
      try {
        const status = await checkInvoice(id)
        if (status === 'paid') navigate(`/orders/${id}/success`, { replace: true })
      } catch {
        // түр алдаа: дараагийн шалгалтаар дахин оролдоно
      } finally {
        checking.current = false
      }
    }, 3000)
    return () => clearInterval(t)
  }, [state, id, navigate])

  // Зөвхөн хөгжүүлэлтийн үед туршихад (production-д харагдахгүй)
  async function handleSandboxPay() {
    const msg = await sandboxRpc(id)
    if (msg) {
      setError(msg)
      return
    }
    navigate(`/orders/${id}/success`)
  }

  if (state === 'notfound') {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-serif text-5xl font-semibold">Төлбөр</h1>
        <p className="mt-6 rounded-3xl border border-dashed border-stone-300 p-12 text-stone-600">
          Захиалга олдсонгүй.
        </p>
        <Link to="/cart" className="mt-6 inline-block rounded-full bg-brand px-7 py-3.5 font-semibold text-white">
          Сагс руу буцах
        </Link>
      </div>
    )
  }

  const bankLinks = invoice?.urls ?? []
  const expired = state === 'expired'
  const qrImageSrc = invoice?.qrImage
    ? invoice.qrImage.startsWith('data:')
      ? invoice.qrImage
      : `data:image/png;base64,${invoice.qrImage}`
    : null

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-serif text-5xl font-semibold">Төлбөр</h1>
        <StepIndicator current={1} />
      </div>

      <div className="mt-8 grid overflow-hidden rounded-[2rem] bg-white shadow-sm md:grid-cols-[1fr_1.2fr]">
        {/* QR */}
        <div className="flex flex-col items-center justify-center gap-5 bg-gradient-to-b from-blush/40 to-blush/20 p-8">
          <div className="flex h-72 w-72 items-center justify-center rounded-3xl bg-white p-5 shadow-sm">
            {state === 'loading' && <Loader2 className="animate-spin text-stone-400" size={32} />}
            {state === 'error' && <p className="text-center text-sm text-red-700">{error}</p>}
            {expired && <p className="text-center text-sm text-stone-600">Хугацаа дууссан</p>}
            {state === 'ready' &&
              (invoice?.qrText ? (
                <QRCodeSVG value={invoice.qrText} size={240} />
              ) : qrImageSrc ? (
                <img src={qrImageSrc} alt="QPay QR" className="h-full w-full object-contain" />
              ) : null)}
          </div>

          {state === 'ready' && (
            <p className="flex items-center gap-2 text-sm text-stone-700">
              <Loader2 size={16} className="animate-spin text-brand" />
              Төлбөр хүлээж байна...
            </p>
          )}
          {(state === 'error' || expired) && (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-full bg-brand px-6 py-2.5 text-sm font-semibold text-white"
            >
              Дахин оролдох
            </button>
          )}
        </div>

        {/* Мэдээлэл */}
        <div className="p-8 md:p-10">
          <p className="text-xs font-semibold tracking-[0.2em] text-stone-500">ТӨЛӨХ ДҮН</p>
          <p className="mt-2 font-serif text-6xl font-semibold">{order ? formatMNT(order.total) : '—'}</p>
          <p className="mt-1 text-sm text-stone-600">
            Захиалгын дугаар: <b className="text-ink">{order?.order_no ?? '—'}</b>
          </p>

          <div className="mt-6 flex items-center gap-4 rounded-3xl bg-stone-100 px-5 py-4">
            <Timer size={22} strokeWidth={1.75} className="text-stone-600" />
            <div>
              <p className="font-serif text-3xl font-semibold leading-none">
                {left === null ? '--:--' : `${pad(Math.floor(left / 60))}:${pad(left % 60)}`}
              </p>
              <p className="mt-1 text-xs text-stone-600">Энэ хугацаанд таны цэцэг хадгалагдана</p>
            </div>
          </div>

          {SHOW_BANKS && bankLinks.length > 0 && (
            <div className="mt-8">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <Smartphone size={16} strokeWidth={1.75} /> Утаснаас банкны аппаар төлөх
              </p>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {(showAllBanks ? bankLinks : bankLinks.slice(0, BANKS_PREVIEW)).map((b) => (
                  <a
                    key={b.name}
                    href={b.link}
                    className="flex items-center gap-3 rounded-2xl border border-stone-200 px-3 py-2.5 text-sm font-semibold hover:bg-stone-50"
                  >
                    <BankLogo bank={b} />
                    <span className="min-w-0 flex-1 leading-tight">{b.name}</span>
                  </a>
                ))}
              </div>
              {bankLinks.length > BANKS_PREVIEW && (
                <button
                  type="button"
                  onClick={() => setShowAllBanks((v) => !v)}
                  className="mt-3 text-sm font-semibold text-brand"
                >
                  {showAllBanks ? 'Цөөлөх' : `Бүгдийг харах (${bankLinks.length})`}
                </button>
              )}
            </div>
          )}

          {invoice?.shortUrl && (
            <a
              href={invoice.shortUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-block text-xs text-stone-500 underline"
            >
              QPay холбоосоор нээх
            </a>
          )}

          {error && state === 'ready' && (
            <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
          )}

          {import.meta.env.DEV && state === 'ready' && (
            <div className="mt-8 rounded-3xl border border-dashed border-stone-300 p-4">
              <p className="flex items-center gap-2 text-xs text-stone-600">
                <FlaskConical size={14} strokeWidth={1.75} /> Sandbox туршилт (зөвхөн хөгжүүлэлтэд)
              </p>
              <button
                type="button"
                onClick={handleSandboxPay}
                className="mt-3 w-full rounded-full bg-green-800 py-3 text-sm font-semibold text-white hover:bg-green-900"
              >
                Төлбөр төлөгдсөн гэж дуурайх
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}