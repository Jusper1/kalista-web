/** Tipe & helper bersama untuk Penjadwalan dan Manajemen Tim. */
import { iso } from './format'

export interface EventPeserta {
  id: number
  name: string
  jabatan: string | null
  peran: string
  status_konfirmasi: string
  bentrok: boolean
}

export interface EventItem {
  id: number
  judul: string
  jenis_event_id: number
  nama_jenis: string
  warna: string | null
  deskripsi: string | null
  tanggal: string
  jam_mulai: string | null
  jam_selesai: string | null
  aturan_ulang: string
  mode_pelaksanaan: string
  lokasi_id: number | null
  nama_lokasi: string | null
  link_online: string | null
  penyelenggara_id: number
  penyelenggara_nama: string
  proyek_id: number | null
  pengingat_menit: number | null
  kirim_email_pengingat: boolean
  status: string
  jumlah_peserta: number
  jumlah_bentrok: number
  teams: { id: number; nama_tim: string }[] | null
  participants: EventPeserta[] | null
}

export interface JenisEvent {
  id: number
  nama_jenis: string
  seharian: boolean
  wajib_mom: boolean
  durasi_bawaan: number | null
  [k: string]: unknown
}

export interface Avail {
  user_id: number
  name: string
  status: string
  keterangan: string | null
  jadwal: { judul: string; jam_mulai: string; jam_selesai: string }[] | null
  sedang_meeting_sampai: string | null
}

export const STATUS_HARI: Record<string, string> = { kantor: 'Kantor', wfh: 'WFH', dinas: 'Site visit', cuti: 'Cuti', sakit: 'Sakit' }

// ───────── kategori jadwal (warna per tim) ─────────

export const WARNA_SEMUA = '#00797e'
export const WARNA_LIBUR = '#dc2626'
const WARNA_TIM_TETAP: Record<string, string> = { iot: '#2563eb', business: '#b7791f', developer: '#7c3aed' }
const PALET = ['#0891b2', '#db2777', '#65a30d', '#ea580c', '#4f46e5']

export function warnaTim(nama: string): string {
  const k = nama.trim().toLowerCase().replace(/^tim\s+/, '')
  if (WARNA_TIM_TETAP[k]) return WARNA_TIM_TETAP[k]
  return PALET[[...k].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 3) % PALET.length]!
}

export function kategoriEvent(e: EventItem, jumlahTim: number): { nama: string; warna: string } {
  if (/libur|cuti/i.test(e.nama_jenis)) return { nama: 'Libur', warna: WARNA_LIBUR }
  const t = e.teams ?? []
  if (t.length === 0 || (jumlahTim > 0 && t.length >= jumlahTim)) return { nama: 'Semua Tim', warna: WARNA_SEMUA }
  return { nama: t.map((x) => x.nama_tim.replace(/^Tim\s+/i, '')).join(' + '), warna: warnaTim(t[0]!.nama_tim) }
}

// ───────── tanggal & jam ─────────

export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
export const mulaiMinggu = (d: Date) => addDays(d, -((d.getDay() + 6) % 7)) // Senin
export const menitDari = (s: string | null | undefined) => (s ? Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5)) : null)
export const hariSingkat = (d: Date) => d.toLocaleDateString('id-ID', { weekday: 'short' })

/** "2026-12-07" + "2026-12-11" -> "7 sampai 11 Des 2026" */
export function rentangTahun(a: Date, b: Date): string {
  const bln = (d: Date) => d.toLocaleDateString('id-ID', { month: 'short' })
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) return `${a.getDate()} sampai ${b.getDate()} ${bln(b)} ${b.getFullYear()}`
  return `${a.getDate()} ${bln(a)} sampai ${b.getDate()} ${bln(b)} ${b.getFullYear()}`
}

export const kunciHari = iso

/** Opsi jam tiap 15 menit (06:00–21:45) untuk dropdown waktu. */
export const OPSI_JAM = Array.from({ length: 64 }, (_, i) => {
  const m = 6 * 60 + i * 15
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
})

/** Susun item berinterval ke "lajur" agar tidak bertumpuk (packing greedy). */
export function aturLajur<T extends { start: number; end: number }>(items: T[]): (T & { lane: number })[] {
  const lastEnd: number[] = []
  return [...items]
    .sort((a, b) => a.start - b.start || b.end - a.end)
    .map((it) => {
      let lane = lastEnd.findIndex((e) => e < it.start)
      if (lane === -1) lane = lastEnd.length
      lastEnd[lane] = it.end
      return { ...it, lane }
    })
}

/** Acuan kapasitas tugas aktif per orang (batang beban di kartu & panel anggota). */
export const BATAS_TUGAS = 10