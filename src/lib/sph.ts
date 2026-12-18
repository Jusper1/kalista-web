import { addDays } from './jadwal'
import { iso } from './format'

export const PPN = 0.11

export const KOP = {
  perusahaan: 'Kinarya Utama Teknik',
  naungan: 'by Kisel Group',
  kota: 'Jakarta',
  namaSingkat: 'PT Kinarya Utama Teknik (KUT)',
  footer: ['Head office, PT Kinarya Utama Teknik', 'Gd. Kinarya Selaras, Jl. TB Simatupang No. 10, Cilandak Barat, Jakarta Selatan 12430'],
}

export interface SphItem {
  service: string
  deskripsi: string
  qty: number
  harga: number
}

export interface TRow {
  id: string
  kind: 'grup' | 'aktivitas'
  nama: string
  sub?: boolean
  mulai: number
  durasi: number
  tgl_mulai: string
  tgl_selesai: string
}

export interface SphData {
  tanggal_surat: string
  kepada: string
  jabatan: string
  instansi: string
  nomor_surat: string
  alamat: string
  perihal: string
  menindaklanjuti: string
  narahubung: string
  penanda_tangan: string
  items: SphItem[]
  syarat: string
  timeline: { mode: 'mandays' | 'rentang'; mulai: string; rows: TRow[] }
}

export const SYARAT_BAWAAN =
  'Harga dalam Rupiah, belum termasuk PPN 11%. Pembayaran lewat invoice setelah BAST, maksimal 30 hari kalender. Penawaran berlaku 14 hari.'

export const itemBaru = (): SphItem => ({ service: '', deskripsi: '', qty: 1, harga: 0 })

export const sphKosong = (): SphData => ({
  tanggal_surat: '',
  kepada: '', jabatan: '', instansi: '', nomor_surat: '', alamat: '', perihal: '', menindaklanjuti: '', narahubung: '', penanda_tangan: '',
  items: [itemBaru()],
  syarat: SYARAT_BAWAAN,
  timeline: { mode: 'mandays', mulai: '', rows: [] },
})

export function sphDari(raw: Partial<SphData> | null | undefined): SphData {
  const b = sphKosong()
  if (!raw || Object.keys(raw).length === 0) return b
  return {
    ...b,
    ...raw,
    items: raw.items?.length ? raw.items : b.items,
    timeline: { ...b.timeline, ...(raw.timeline ?? {}), rows: raw.timeline?.rows ?? [] },
  }
}

export function sphAdaIsi(d: SphData): boolean {
  return !!(d.nomor_surat || d.kepada || d.perihal || d.instansi || d.items.some((i) => i.service || i.harga) || d.timeline.rows.length)
}

export const rupiah = (n: number) => `Rp${Math.round(n).toLocaleString('id-ID')}`

export function hitungBiaya(items: SphItem[]) {
  const total = items.reduce((a, i) => a + (Number(i.qty) || 0) * (Number(i.harga) || 0), 0)
  const ppn = Math.round(total * PPN)
  return { total, ppn, grand: total + ppn }
}

export interface TView extends TRow {
  no: string
  level: number
  start: number | null
  end: number | null
}

const hari = (a: string, b: string) => {
  const p = (s: string) => {
    const [y, m, d] = s.slice(0, 10).split('-').map(Number)
    return Date.UTC(y!, m! - 1, d!)
  }
  return Math.round((p(b) - p(a)) / 86_400_000)
}

export function hitungTimeline(tl: SphData['timeline']) {
  const rows = tl.rows
  const awal = tl.mode === 'rentang' ? rows.filter((r) => r.kind === 'aktivitas' && r.tgl_mulai).map((r) => r.tgl_mulai).sort()[0] ?? '' : ''
  const out: TView[] = []
  const counters: number[] = []
  let lastGroupLevel = -1
  for (const r of rows) {
    let level: number
    if (r.kind === 'grup') level = r.sub && lastGroupLevel >= 0 ? 1 : 0
    else level = lastGroupLevel + 1
    if (r.kind === 'grup') lastGroupLevel = level
    counters[level] = (counters[level] ?? 0) + 1
    counters.length = level + 1
    let start: number | null = null
    let end: number | null = null
    if (r.kind === 'aktivitas') {
      if (tl.mode === 'mandays') {
        if (r.mulai > 0 && r.durasi > 0) {
          start = r.mulai - 1
          end = r.mulai - 1 + r.durasi - 1
        }
      } else if (awal && r.tgl_mulai && r.tgl_selesai && r.tgl_selesai >= r.tgl_mulai) {
        start = hari(awal, r.tgl_mulai)
        end = hari(awal, r.tgl_selesai)
      }
    }
    out.push({ ...r, no: counters.join('.'), level, start, end })
  }
  out.forEach((g, i) => {
    if (g.kind !== 'grup') return
    let lo: number | null = null
    let hi: number | null = null
    for (let j = i + 1; j < out.length; j++) {
      const c = out[j]!
      if (c.kind === 'grup' && c.level <= g.level) break
      if (c.kind === 'aktivitas' && c.start != null && c.end != null) {
        lo = lo == null ? c.start : Math.min(lo, c.start)
        hi = hi == null ? c.end : Math.max(hi, c.end)
      }
    }
    g.start = lo
    g.end = hi
  })
  const ends = out.filter((r) => r.end != null).map((r) => r.end!)
  const total = ends.length ? Math.max(...ends) + 1 : 0
  return { rows: out, total, awal }
}

export function hariKerjaKe(mulai: string, n: number, libur: Set<string>): string {
  if (!mulai || n < 1) return ''
  let d = new Date(mulai + 'T00:00')
  let hitung = 0
  for (let guard = 0; guard < 1500; guard++) {
    const k = iso(d)
    const wk = d.getDay()
    if (wk !== 0 && wk !== 6 && !libur.has(k)) {
      hitung++
      if (hitung === n) return k
    }
    d = addDays(d, 1)
  }
  return ''
}