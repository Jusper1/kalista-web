import { useQuery } from '@tanstack/react-query'
import { get } from '@/lib/api'

export interface Opt {
  id: number
  [k: string]: unknown
}

/** Data dropdown (/api/options/*): cukup login, di-cache lama karena jarang berubah. */
export function useOptions<T extends Opt = Opt>(name: 'proyek' | 'lokasi' | 'jenis-event' | 'tim' | 'users') {
  return useQuery({
    queryKey: ['options', name],
    queryFn: () => get<T[]>(`/api/options/${name}`),
    staleTime: 5 * 60_000,
  })
}
