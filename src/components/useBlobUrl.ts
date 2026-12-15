import { useEffect, useState } from 'react'
import { fetchBlob } from '@/lib/api'

export function useBlobUrl(url: string | null | undefined, version = 0): string | null {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    if (!url) {
      setSrc(null)
      return
    }
    let alive = true
    let made: string | null = null
    fetchBlob(url)
      .then((b) => {
        if (!alive) return
        made = URL.createObjectURL(b)
        setSrc(made)
      })
      .catch(() => alive && setSrc(null))
    return () => {
      alive = false
      if (made) URL.revokeObjectURL(made)
    }
  }, [url, version])
  return src
}