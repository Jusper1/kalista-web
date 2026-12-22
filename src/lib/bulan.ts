import { iso, namaBulan } from './format'

export function daftarBulan(jumlah = 12): { value: string; label: string }[] {
  const now = new Date()
  return Array.from({ length: jumlah }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    return { value: iso(d).slice(0, 7), label: `${namaBulan(d.getMonth())} ${d.getFullYear()}` }
  })
}

export const labelBulan = (v: string) => {
  const [y, m] = v.split('-').map(Number)
  return y && m ? `${namaBulan(m - 1)} ${y}` : v
}