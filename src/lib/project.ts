import { rentangTgl, tgl, tglSingkat } from './format'

export interface Proyek {
  id: number
  kode_proyek: string
  nama_proyek: string
  klien_unit: string | null
  pic_id: number | null
  pic_nama: string | null
  deskripsi: string | null
  tanggal_mulai: string | null
  tanggal_selesai: string | null
  progres: number
  status: string
}

export interface PhaseAnggota {
  user_id: number
  nama: string
  peran: string
}

export interface Phase {
  id: number
  urutan: number
  nama_phase: string
  tanggal_mulai: string | null
  tanggal_selesai: string | null
  status: string
  anggota: PhaseAnggota[] | null
}

export interface Material {
  id: number
  nama_file: string
  ukuran: number
  nama_pengunggah: string | null
  created_at?: string
}

export interface ProyekDetail extends Proyek {
  phases: Phase[] | null
  materials: Material[] | null
}

export const PERAN_BAWAAN = ['UI/UX', 'Frontend', 'Backend', 'QA']
export const STATUS_PHASE_LABEL: Record<string, string> = { belum_mulai: 'Belum mulai', berjalan: 'Berjalan', selesai: 'Selesai' }
export const STATUS_PROYEK_LABEL: Record<string, string> = {
  draft: 'Draft',
  persiapan: 'Belum mulai',
  berjalan: 'Berjalan',
  selesai: 'Selesai',
  diarsipkan: 'Diarsipkan',
}

const hariAntara = (a: string, b: string) => {
  const p = (s: string) => {
    const [y, m, d] = s.slice(0, 10).split('-').map(Number)
    return Date.UTC(y!, m! - 1, d!)
  }
  return Math.round((p(b) - p(a)) / 86_400_000)
}
export { hariAntara }

export function statusTampil(p: Pick<Proyek, 'status' | 'tanggal_selesai'>, hariIni: string): { label: string; tone: string } {
  if (p.status === 'berjalan') {
    const sisa = p.tanggal_selesai ? hariAntara(hariIni, p.tanggal_selesai) : null
    if (sisa != null && sisa <= 14) return { label: sisa < 0 ? 'Lewat deadline' : 'Mendekati deadline', tone: 'mendekati' }
    return { label: 'Sesuai jadwal', tone: 'sesuai_jadwal' }
  }
  if (p.status === 'draft') return { label: 'Draft', tone: 'draft' }
  if (p.status === 'persiapan') return { label: 'Belum mulai', tone: 'persiapan' }
  if (p.status === 'selesai') return { label: 'Selesai', tone: 'selesai' }
  return { label: STATUS_PROYEK_LABEL[p.status] ?? p.status, tone: p.status }
}

export function phaseTone(status: string): string {
  return status === 'selesai' ? 'selesai' : status === 'berjalan' ? 'berjalan' : 'belum_mulai'
}

export function rentangSd(a: string | null, b: string | null): string {
  if (a && b) return rentangTgl(a, b).replace(' sampai ', ' s.d. ')
  return a ? tgl(a) : b ? tgl(b) : '—'
}

export function timeline(a: string | null, b: string | null): string {
  if (!a && !b) return '—'
  if (a && b) return `${a.slice(0, 4) === b.slice(0, 4) ? tglSingkat(a) : tgl(a)} s.d. ${tgl(b)}`
  return a ? tgl(a) : tgl(b)
}

export function daftarPeran(phases: Phase[]): string[] {
  const dipakai = new Set(phases.flatMap((p) => (p.anggota ?? []).map((a) => a.peran)))
  return [...PERAN_BAWAAN, ...[...dipakai].filter((r) => !PERAN_BAWAAN.includes(r))]
}

export const ukuranFile = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`)

export const phaseBerjalan = (phases: Phase[] | null | undefined) => (phases ?? []).find((p) => p.status === 'berjalan')
export const anggotaUnik = (phases: Phase[] | null | undefined) => new Set((phases ?? []).flatMap((p) => (p.anggota ?? []).map((a) => a.user_id)))

export const MATERI_EXT = ['.pptx', '.pdf', '.docx', '.xlsx', '.png', '.jpg', '.jpeg']
export const MATERI_MAX = 10 * 1024 * 1024