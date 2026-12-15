import type { IconName } from '@/components/icons'

export interface Notif {
  id: number
  tipe: string
  judul: string
  isi: string | null
  dibaca_at: string | null
  created_at: string
  ref_tabel?: string | null
  ref_id?: number | null
}

/**
 * MODE PRATINJAU DESAIN: selama backend notifikasi belum terisi (daftar kosong atau API belum siap),
 * lonceng menampilkan contoh data seperti di desain. Ubah ke `false` bila sudah tidak diperlukan.
 */
export const PRATINJAU_NOTIFIKASI = true

const menit = (n: number) => new Date(Date.now() - n * 60_000).toISOString().slice(0, 19).replace('T', ' ')

export function contohNotif(): Notif[] {
  return [
    { id: -1, tipe: 'tugas_baru', judul: 'Rara Puspita memberi tugas baru', isi: 'Perbaiki validasi form Buat MoM', dibaca_at: null, created_at: menit(5) },
    { id: -2, tipe: 'wfh', judul: 'Laporan WFH 3 Des disetujui', isi: 'Ifan Ramadhan, Manajer IT', dibaca_at: null, created_at: menit(60) },
    { id: -3, tipe: 'domain', judul: 'Pengajuan domain diterima Tim Infra', isi: 'kalista.kiselindonesia.com', dibaca_at: null, created_at: menit(120) },
    { id: -4, tipe: 'deadline', judul: 'Deadline besok', isi: 'Konfigurasi gateway LoRa site Cikarang', dibaca_at: '1', created_at: menit(24 * 60) },
    { id: -5, tipe: 'project', judul: 'Kamu masuk ke project baru', isi: 'Tracker Armada Logistik, peran UI/UX', dibaca_at: '1', created_at: menit(2 * 24 * 60) },
  ]
}

export function ikonNotif(tipe: string): IconName {
  const t = tipe.toLowerCase()
  if (t.includes('tugas')) return 'clipboardList'
  if (t.includes('deadline') || t.includes('pengingat') || t.includes('event')) return 'alarm'
  if (t.includes('mom')) return 'fileText'
  if (t.includes('wfh')) return 'checkCircle'
  if (t.includes('domain')) return 'globe'
  if (t.includes('project') || t.includes('proyek')) return 'briefcase'
  return 'bell'
}