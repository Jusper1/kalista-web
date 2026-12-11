/** Pemetaan kode_menu dari backend ke path halaman. Urutan sidebar mengikuti data akses dari /api/me. */
export const MENU_PATH: Record<string, string> = {
  analitik_admin: '/dashboard',
  tugas_saya: '/tugas',
  tugas_selesai: '/tugas-selesai',
  penjadwalan: '/penjadwalan',
  manajemen_tim: '/tim',
  manajemen_project: '/project',
  mom: '/mom',
  wfh: '/wfh',
  data_karyawan: '/karyawan',
  proyek: '/proyek',
  lokasi: '/lokasi',
  jenis_event: '/jenis-event',
  manajemen_role: '/role',
  profil: '/profil',
}
