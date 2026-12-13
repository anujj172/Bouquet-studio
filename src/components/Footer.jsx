import { Link } from 'react-router-dom'
import { Clock, Flower2, MapPin } from 'lucide-react'

const LINKS = [
  { to: '/', label: 'Нүүр' },
  { to: '/ready', label: 'Бэлэн баглаа' },
  { to: '/#my-bouquet', label: 'Миний баглаа' },
]

export default function Footer() {
  const heading = 'text-sm font-bold text-ink'

  return (
    <footer className="mt-12 border-t border-stone-200/70 bg-blush/40 text-ink">
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-7 md:grid-cols-[1.2fr_1fr_1fr]">
        <div>
          <Link to="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-white">
              <Flower2 size={16} strokeWidth={1.75} />
            </span>
            <span className="font-serif text-lg font-semibold">
              Bouquet <i className="text-brand">Studio</i>
            </span>
          </Link>
          <p className="mt-2 max-w-xs text-xs leading-relaxed text-stone-600">
            Цэцгээ өөрөө сонгож, баглаагаа өөрийнхөөрөө зохионо.
          </p>
        </div>

        <nav aria-label="Цэс">
          <p className={heading}>Цэс</p>
          <ul className="mt-2 space-y-1.5 text-sm">
            {LINKS.map((l) => (
              <li key={l.label}>
                <Link to={l.to} className="text-stone-600 transition hover:text-brand">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <p className={heading}>Холбоо барих</p>
          <ul className="mt-2 space-y-1.5 text-sm text-stone-600">
            <li className="flex items-center gap-2">
              <MapPin size={15} strokeWidth={1.75} className="shrink-0 text-brand" />
              Сүхбаатар дүүрэг, 1-р хороо
            </li>
            <li className="flex items-center gap-2">
              <Clock size={15} strokeWidth={1.75} className="shrink-0 text-brand" />
              Өдөр бүр 09:00–20:00
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-stone-200/70">
        <p className="mx-auto max-w-7xl px-4 py-2.5 text-xs text-stone-500">
          © {new Date().getFullYear()} Bouquet Studio
        </p>
      </div>
    </footer>
  )
}