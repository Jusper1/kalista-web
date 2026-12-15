import type { IconName } from './icons'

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

/** Ikon sidebar per kode_menu (kode dari master_menu). */
export const MENU_ICON: Record<string, IconName> = {
  analitik_admin: 'grid',
  analitik_personal: 'analytics',
  tugas_saya: 'clipboardList',
  tugas_selesai: 'checkCircle',
  penjadwalan: 'calendarClock',
  manajemen_tim: 'users',
  manajemen_project: 'briefcase',
  mom: 'fileText',
  wfh: 'home',
  pembuatan_domain: 'globe',
  reset_password_zimbra: 'key',
  data_karyawan: 'userSquare',
  proyek: 'folder',
  lokasi: 'map',
  jenis_event: 'grid',
  manajemen_role: 'shield',
  profil: 'userCircle',
}