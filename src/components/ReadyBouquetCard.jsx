import BouquetArt from './BouquetArt'
import { formatMNT } from '../lib/format'

export default function ReadyBouquetCard({ bouquet, onOpen }) {
  const fancy = bouquet.wrapping?.name === 'Гоёлын боолт'
  const items = bouquet.items.map((i) => ({
    id: i.flower.id,
    color: i.flower.color,
    image: i.flower.bouquet_image_url || i.flower.image_url,
    qty: i.qty,
  }))
  const soldOut = bouquet.available <= 0

  return (
    <button type="button" onClick={() => onOpen(bouquet)} className="group block w-full text-left">
      <div className="relative flex aspect-[2/3] w-full items-center justify-center overflow-hidden rounded-xl bg-linear-to-b from-blush/30 to-blush/70 transition group-hover:shadow-lg">
        {bouquet.isPhoto ? (
          <img
            src={bouquet.image_url}
            alt={bouquet.name}
            className={
              'absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105 ' +
              (soldOut ? 'grayscale' : '')
            }
          />
        ) : (
          <div className={'w-full transition duration-300 group-hover:scale-105 ' + (soldOut ? 'grayscale' : '')}>
            <BouquetArt
              items={items}
              fancy={fancy}
              accessories={bouquet.accessories}
              hasCard={(bouquet.accessories?.card ?? 0) > 0}
              wrapColor={bouquet.wrap_color || undefined}
              ribbonColor={bouquet.ribbon_color || undefined}
              className="w-full bg-transparent"
            />
          </div>
        )}
        <span className="absolute right-0 top-0 rounded-bl-xl bg-ink/80 px-3 py-1.5 text-[11px] font-bold text-white">
          {formatMNT(bouquet.price)}
        </span>
        {soldOut && (
          <span className="absolute inset-0 flex items-center justify-center bg-black/40">
            <span className="rounded-full bg-white px-5 py-2 text-sm font-bold text-ink">Дууссан</span>
          </span>
        )}
        {!bouquet.isPhoto && !soldOut && (
          <span className="absolute inset-x-4 bottom-3 rounded-lg bg-brand py-1.5 text-center text-xs font-bold text-white">
            Өөрчилж болно
          </span>
        )}
      </div>
      <h3 className="mt-2 truncate font-serif text-lg font-semibold">{bouquet.name}</h3>
      <p className="truncate text-xs text-stone-600">{bouquet.description}</p>
    </button>
  )
}