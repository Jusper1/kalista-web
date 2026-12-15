/** Tipe & konstanta bersama untuk halaman Tugas Saya / Tugas Selesai / form tugas. */

export interface Penerima {
  id: number
  name: string
}

export interface Tugas {
  id: number
  judul: string
  jenis_tugas: string
  prioritas: string
  proyek_nama: string | null
  diberikan_oleh_nama: string
  diberikan_oleh_saya: boolean
  deadline: string
  tanggal_selesai: string | null
  status: string
  terlambat: boolean
  ketepatan: { label: string; hari: number } | null
  penerima: Penerima[]
}

export interface Riwayat {
  status_lama: string | null
  status_baru: string | null
  diubah_oleh: string | null
  waktu: string
  /** Diisi backend bila fitur catatan update sudah ditambahkan. */
  catatan?: string | null
}

export interface Peringatan {
  user_id: number
  nama: string
  status: string
  dari: string
  sampai: string
  mengenai_deadline: boolean
  pesan: string
}

export interface TugasDetail extends Tugas {
  deskripsi: string | null
  proyek_id: number | null
  event_id: number | null
  event_judul: string | null
  diberikan_oleh_id: number
  tanggal_mulai: string | null
  blok_waktu: boolean
  riwayat: Riwayat[] | null
  peringatan: Peringatan[] | null
}

export const JENIS_LABEL: Record<string, string> = {
  development: 'Development',
  bug_fixing: 'Bug Fixing',
  lainnya: 'Lainnya',
}

export const PRIORITAS_LABEL: Record<string, string> = { rendah: 'Rendah', sedang: 'Sedang', tinggi: 'Tinggi' }

export const STATUS_LABEL: Record<string, string> = {
  belum_mulai: 'Belum Mulai',
  dikerjakan: 'Dikerjakan',
  selesai: 'Selesai',
  terlambat: 'Terlambat',
}

export function ketepatanTeks(k: Tugas['ketepatan']): { text: string; tone: string } | null {
  if (!k) return null
  if (k.label === 'telat') return { text: `Telat ${k.hari} hari`, tone: 'telat' }
  if (k.label === 'lebih_cepat') return { text: `Lebih cepat ${k.hari} hari`, tone: 'lebih_cepat' }
  return { text: 'Tepat waktu', tone: 'tepat_waktu' }
}