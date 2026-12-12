import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  ArrowLeft,
  Boxes,
  ChefHat,
  ClipboardList,
  CreditCard,
  Flower2,
  Gift,
  LayoutGrid,
  Menu,
  Settings,
  Sparkles,
  Tag,
  Users,
  X,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

const MAIN = [
  { to: '/admin', label: 'Самбар', icon: LayoutGrid, ready: true },
  { to: '/admin/orders', label: 'Захиалга', icon: ClipboardList, ready: true },
  { to: '/admin/florist', label: 'Флорист', icon: ChefHat, ready: true },
  { to: '/admin/flowers', label: 'Цэцэг', icon: Flower2, ready: true },
  { to: '/admin/categories', label: 'Ангилал', icon: Tag, ready: true },
  { to: '/admin/stock', label: 'Нөөц', icon: Boxes, ready: true },
  { to: '/admin/decor', label: 'Чимэглэл ба боолт', icon: Sparkles, ready: true },
]
const OTHER = [
  { to: '/admin/bouquets', label: 'Бэлэн баглаа', icon: Gift, ready: true },
  { to: '/admin/users', label: 'Хэрэглэгч', icon: Users, ready: true },
  { to: '/admin/payments', label: 'Төлбөр', icon: CreditCard, ready: true },
  { label: 'Тохиргоо', icon: Settings },
]

function NavItem({ item, active, onNavigate }) {
  const Icon = item.icon
  const base = 'flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold transition'
  if (!item.ready) {
    return (
      <div title="Удахгүй" className={base + ' cursor-not-allowed text-white/40'}>
        <Icon size={18} strokeWidth={1.75} />
        {item.label}
      </div>
    )
  }
  return (
    <Link
      to={item.to}
      onClick={onNavigate}
      className={base + (active ? ' bg-blush text-ink' : ' text-white/80 hover:bg-white/10')}
    >
      <Icon size={18} strokeWidth={1.75} />
      {item.label}
    </Link>
  )
}

export default function AdminLayout({ children }) {
  const { profile, user } = useAuth()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const name = profile?.full_name || user?.email?.split('@')[0] || 'admin'

  const isActive = (item) => item.to === pathname

  return (
    // Үндсэн Header-ийг бүрхэж, бүтэн дэлгэцээр харагдана
    <div className="fixed inset-0 z-50 flex bg-cream">
      {open && <div className="fixed inset-0 z-10 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}

      <aside
        className={
          'fixed inset-y-0 left-0 z-20 flex w-72 flex-col overflow-y-auto bg-ink p-5 text-white transition-transform lg:static lg:translate-x-0 ' +
          (open ? 'translate-x-0' : '-translate-x-full')
        }
      >
        <div className="flex items-center gap-3 px-2 py-2">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-blush text-ink">
            <Flower2 size={22} strokeWidth={1.75} />
          </span>
          <span className="font-serif text-2xl font-semibold">Studio Admin</span>
        </div>

        <nav className="mt-8 space-y-1">
          {MAIN.map((i) => (
            <NavItem key={i.label} item={i} active={isActive(i)} onNavigate={() => setOpen(false)} />
          ))}
        </nav>

        <p className="mt-8 px-4 text-xs font-semibold tracking-widest text-white/40">БУСАД</p>
        <nav className="mt-2 space-y-1">
          {OTHER.map((i) => (
            <NavItem key={i.label} item={i} active={isActive(i)} onNavigate={() => setOpen(false)} />
          ))}
        </nav>

        <Link
          to="/"
          className="mt-auto flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold text-white/80 hover:bg-white/10"
        >
          <ArrowLeft size={18} strokeWidth={1.75} />
          Дэлгүүр рүү
        </Link>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-stone-200/70 px-5 py-4 lg:px-10">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Цэс"
              onClick={() => setOpen(true)}
              className="rounded-full p-2 hover:bg-stone-100 lg:hidden"
            >
              {open ? <X size={20} /> : <Menu size={20} />}
            </button>
            <span className="text-sm text-stone-600">Bouquet Studio · Удирдлага</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blush/50 text-sm font-semibold uppercase">
              {name[0]}
            </span>
            <span className="text-sm font-semibold">{name}</span>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-5 py-8 lg:px-10">{children}</main>
      </div>
    </div>
  )
}