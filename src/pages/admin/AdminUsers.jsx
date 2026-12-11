import { useEffect, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, Eye, RefreshCw, Search, X } from 'lucide-react'
import AdminLayout from './AdminLayout'
import { supabase } from '../../lib/supabaseClient'
import { formatMNT } from '../../lib/format'

const PER_PAGE = 10
const formatDate = (v) => new Date(v).toLocaleDateString('en-GB')
const iconBtn = 'rounded-full p-2.5 hover:bg-stone-100 disabled:opacity-30'

function RoleBadge({ role }) {
  const admin = role === 'admin'
  return (
    <span className={'rounded-full px-3 py-1 text-xs font-semibold ' + (admin ? 'bg-brand text-white' : 'bg-green-100 text-green-900')}>
      {admin ? 'Админ' : 'Хэрэглэгч'}
    </span>
  )
}

function UserDialog({ user, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const info = [
    ['И-мэйл', user.email],
    ['Утас', user.phone || '—'],
    ['Бүртгүүлсэн', formatDate(user.created_at)],
    ['Захиалгын тоо', user.order_count],
    ['Төлсөн нийт дүн', formatMNT(user.paid_total)],
  ]

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl font-semibold">{user.full_name || 'Нэр оруулаагүй'}</h2>
            <div className="mt-2"><RoleBadge role={user.role} /></div>
          </div>
          <button type="button" onClick={onClose} aria-label="Хаах" className={iconBtn}>
            <X size={18} />
          </button>
        </div>

        <dl className="mt-5 divide-y divide-stone-100 text-sm">
          {info.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 py-2.5">
              <dt className="text-stone-500">{label}</dt>
              <dd className="min-w-0 break-all text-right font-semibold">{value}</dd>
            </div>
          ))}
        </dl>

        <p className="mt-5 text-xs font-semibold tracking-widest text-stone-500">ХАЯГ</p>
        {user.addresses.length === 0 && <p className="mt-2 text-sm text-stone-500">Хаяг бүртгээгүй.</p>}
        {user.addresses.map((a, i) => (
          <div key={i} className="mt-2 rounded-2xl bg-stone-50 p-3 text-sm">
            <p className="font-semibold">{a.label}{a.is_default && ' · Үндсэн'}</p>
            <p className="text-stone-600">{a.district}, {a.address}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function AdminUsers() {
  const [version, setVersion] = useState(0)
  const [result, setResult] = useState({ version: -1, rows: [], error: '' })
  const [q, setQ] = useState('')
  const [role, setRole] = useState('all')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(null)

  const loading = result.version !== version

  useEffect(() => {
    let alive = true
    supabase.rpc('admin_list_users').then(({ data, error }) => {
      if (alive) setResult({ version, rows: data ?? [], error: error?.message ?? '' })
    })
    return () => {
      alive = false
    }
  }, [version])

  const needle = q.trim().toLowerCase()
  const list = result.rows.filter(
    (u) =>
      (role === 'all' || (role === 'admin') === (u.role === 'admin')) &&
      (!needle || [u.full_name, u.email, u.phone].some((v) => v?.toLowerCase().includes(needle)))
  )
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE))
  const current = Math.min(page, pages)
  const rows = list.slice((current - 1) * PER_PAGE, current * PER_PAGE)

  return (
    <AdminLayout>
      <div className="mx-auto max-w-7xl">
        <p className="text-xs font-semibold tracking-[0.2em] text-stone-500">БҮРТГЭЛ</p>
        <h1 className="mt-1 font-serif text-5xl font-semibold">Хэрэглэгч</h1>

        <div className="mt-6 rounded-3xl bg-white shadow-sm">
          <div className="flex flex-wrap items-center gap-3 p-5">
            <label className="flex min-w-60 flex-1 items-center gap-3 rounded-full border border-stone-300 px-5 py-3">
              <Search size={18} className="text-stone-500" />
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value)
                  setPage(1)
                }}
                placeholder="Нэр, и-мэйл, утсаар хайх…"
                className="w-full bg-transparent text-sm outline-none"
              />
            </label>
            <div className="relative">
              <select
                value={role}
                onChange={(e) => {
                  setRole(e.target.value)
                  setPage(1)
                }}
                aria-label="Эрх"
                className="min-w-44 appearance-none rounded-full border border-stone-300 bg-white py-3 pl-5 pr-12 text-sm outline-none focus:border-brand"
              >
                <option value="all">Бүх хэрэглэгч</option>
                <option value="user">Хэрэглэгч</option>
                <option value="admin">Админ</option>
              </select>
              <ChevronDown
                size={18}
                className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-stone-500"
              />
            </div>
            <button type="button" onClick={() => setVersion((v) => v + 1)} aria-label="Шинэчлэх" className={iconBtn}>
              <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>

          {result.error && (
            <p className="mx-5 mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
              Өгөгдөл уншиж чадсангүй: {result.error}
            </p>
          )}

          <div className="overflow-x-auto border-t border-stone-100">
            <table className="w-full min-w-180 text-left text-sm">
              <thead>
                <tr className="text-xs text-stone-500">
                  {['Нэр', 'И-мэйл', 'Утас', 'Эрх', 'Бүртгүүлсэн', 'Мэдээлэл'].map((h) => (
                    <th key={h} className="px-5 py-3 font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((u) => (
                  <tr key={u.id} className="border-t border-stone-100 hover:bg-stone-50">
                    <td className="px-5 py-4 font-semibold">{u.full_name || 'Нэр оруулаагүй'}</td>
                    <td className="px-5 py-4">{u.email}</td>
                    <td className="px-5 py-4">{u.phone || '—'}</td>
                    <td className="px-5 py-4"><RoleBadge role={u.role} /></td>
                    <td className="px-5 py-4">{formatDate(u.created_at)}</td>
                    <td className="px-5 py-4">
                      <button type="button" onClick={() => setSelected(u)} aria-label="Мэдээлэл харах" className={iconBtn}>
                        <Eye size={18} />
                      </button>
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-stone-500">
                      {loading ? 'Уншиж байна…' : 'Хэрэглэгч олдсонгүй.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-stone-100 px-5 py-4 text-sm text-stone-500">
            <span>{list.length} хэрэглэгч · {current}/{pages} хуудас</span>
            <div className="flex gap-2">
              <button type="button" aria-label="Өмнөх" disabled={current <= 1} onClick={() => setPage(current - 1)} className={iconBtn}>
                <ChevronLeft size={18} />
              </button>
              <button type="button" aria-label="Дараах" disabled={current >= pages} onClick={() => setPage(current + 1)} className={iconBtn}>
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {selected && <UserDialog user={selected} onClose={() => setSelected(null)} />}
    </AdminLayout>
  )
}