import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

// Зургаар оруулсан бэлэн баглааны зургийг { баглааны id: холбоос } хэлбэрээр буцаана
export function useBouquetPhotos(ids) {
  const key = [...new Set(ids.filter(Boolean))].sort().join(',')
  const [photos, setPhotos] = useState({})

  useEffect(() => {
    if (!key) return
    let alive = true
    supabase
      .from('bouquets')
      .select('id, image_url, bouquet_items ( qty )')
      .in('id', key.split(','))
      .then(({ data, error }) => {
        if (!alive || error) return
        const found = data.filter((b) => b.image_url && b.bouquet_items.length === 0)
        setPhotos(Object.fromEntries(found.map((b) => [b.id, b.image_url])))
      })
    return () => {
      alive = false
    }
  }, [key])

  return photos
}