const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const BULAN_PANJANG = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]

export function tgl(s?: string | null): string {
  if (!s) return '-'
  const [y, m, d] = s.slice(0, 10).split('-').map(Number)
  if (!y || !m || !d) return s
  return `${d} ${BULAN[m - 1]} ${y}`
}

export const namaBulan = (m0: number) => BULAN_PANJANG[m0]

export function iso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export const jam = (s?: string | null) => (s ? s.slice(0, 5) : '')

export function inisial(nama: string): string {
  return nama
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')
}

export const label = (s: string) => s.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())

export function tglPanjang(d: Date = new Date()): string {
  return d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

export function tglJam(s?: string | null): string {
  if (!s) return '-'
  const t = s.replace(' ', 'T')
  return `${tgl(t)}, ${t.slice(11, 16).replace(':', '.')}`
}

export function lalu(s: string, now: Date = new Date()): string {
  const d = new Date(s.replace(' ', 'T'))
  if (Number.isNaN(d.getTime())) return ''
  const menit = Math.max(0, Math.floor((now.getTime() - d.getTime()) / 60_000))
  if (menit < 1) return 'Baru saja'
  if (menit < 60) return `${menit} menit lalu`
  const jamN = Math.floor(menit / 60)
  if (jamN < 24) return `${jamN} jam lalu`
  const hari = Math.floor(jamN / 24)
  if (hari === 1) return 'Kemarin'
  if (hari < 30) return `${hari} hari lalu`
  return tgl(s)
}

export function selisihHari(a: string, b: string): number {
  const p = (s: string) => {
    const [y, m, d] = s.slice(0, 10).split('-').map(Number)
    return Date.UTC(y!, m! - 1, d!)
  }
  return Math.round((p(b) - p(a)) / 86_400_000)
}

export function rentangTgl(a: string, b: string): string {
  const [ya, ma, da] = a.slice(0, 10).split('-').map(Number)
  const [yb, mb, db] = b.slice(0, 10).split('-').map(Number)
  if (!ya || !yb) return ''
  if (a.slice(0, 10) === b.slice(0, 10)) return `${da} ${BULAN[ma! - 1]}`
  if (ma === mb && ya === yb) return `${da} sampai ${db} ${BULAN[mb! - 1]}`
  return `${da} ${BULAN[ma! - 1]} sampai ${db} ${BULAN[mb! - 1]}`
}

export function namaDepanGabung(names: string[]): string {
  const f = names.map((n) => n.trim().split(/\s+/)[0] ?? n)
  if (f.length <= 1) return f[0] ?? ''
  if (f.length === 2) return `${f[0]} dan ${f[1]}`
  return `${f.slice(0, -1).join(', ')}, dan ${f[f.length - 1]}`
}

export function tglSingkat(s?: string | null): string {
  if (!s) return '-'
  const [, m, d] = s.slice(0, 10).split('-').map(Number)
  if (!m || !d) return s
  return `${d} ${BULAN[m - 1]}`
}