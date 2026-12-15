export const STATUS_WFH: Record<string, string> = {
  draft: 'Draft',
  menunggu_persetujuan: 'Menunggu Review',
  disetujui: 'Disetujui',
  perlu_revisi: 'Perlu Revisi',
}

export const STATUS_AKTIVITAS: Record<string, string> = {
  selesai: 'Selesai',
  dikerjakan: 'Dikerjakan',
  belum_selesai: 'Belum selesai',
}

export interface Persetujuan {
  id: number
  urutan: number
  approver_id: number
  approver_nama: string
  jabatan_approver: string | null
  status: string
  catatan: string | null
  tanggal_aksi: string | null
}

export interface WfhRow {
  id: number
  user_id: number
  nama: string
  tanggal: string
  jam_mulai: string
  jam_selesai: string
  lokasi_kerja: string | null
  status: string
  dikirim_at: string | null
  jumlah_aktivitas: number
  persetujuan: Persetujuan[] | null
}

export function jamKerja(mulai: string, selesai: string): string {
  const [a, b] = [mulai, selesai].map((t) => {
    const [h, m] = t.split(':').map(Number)
    return (h ?? 0) * 60 + (m ?? 0)
  })
  const menit = Math.max(0, (b ?? 0) - (a ?? 0))
  return `${(menit / 60).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jam`
}

export function hariTgl(s: string): string {
  const d = new Date(`${s.slice(0, 10)}T00:00:00`)
  return d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })
}