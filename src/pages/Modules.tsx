import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { errorMessage, send } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { Badge, Button } from '@/components/ui'
import { jam, label, tgl } from '@/lib/format'
import ResourceList, { fmt } from './ResourceList'

export function Karyawan() {
  const { can } = useAuth()
  const qc = useQueryClient()
  const sinkron = useMutation({
    mutationFn: () => send<{ message?: string }>('post', '/api/karyawan/sinkron'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['resource', '/api/karyawan'] })
      alert('Sinkronisasi selesai')
    },
    onError: (e) => alert(errorMessage(e)),
  })
  return (
    <ResourceList
      title="Data Karyawan"
      subtitle="Disinkronkan dari HRIS Marissa"
      menu="data_karyawan"
      endpoint="/api/karyawan"
      actions={
        can('data_karyawan', 'ubah') && (
          <Button variant="ghost" className="!text-brand" disabled={sinkron.isPending} onClick={() => sinkron.mutate()}>
            {sinkron.isPending ? 'Menyinkronkan…' : 'Sinkron dari Marissa'}
          </Button>
        )
      }
      columns={[
        { header: 'Nama', key: 'nama_karyawan' },
        { header: 'NIK', key: 'nik' },
        { header: 'Jabatan', key: 'jabatan' },
        { header: 'Divisi', key: 'divisi' },
        { header: 'Role', key: 'nama_role', render: (r) => (r.nama_role ? String(r.nama_role) : <Badge tone="sedang">Belum ada role</Badge>) },
        { header: 'Akun', key: 'punya_akun', render: (r) => (r.user_id ? 'Punya akun' : '—') },
      ]}
    />
  )
}

export const Proyek = () => (
  <ResourceList
    title="Proyek"
    subtitle="Daftar proyek yang dipakai di tugas dan event"
    menu="proyek"
    endpoint="/api/proyek"
    deletable
    columns={[
      { header: 'Kode', key: 'kode_proyek' },
      { header: 'Nama proyek', key: 'nama_proyek' },
      { header: 'Klien / unit', key: 'klien_unit' },
      { header: 'PIC', key: 'pic_nama' },
      { header: 'Progres', key: 'progres', render: (r) => `${r.progres ?? 0}%` },
      { header: 'Status', key: 'status', render: fmt.badge('status') },
    ]}
  />
)

export const Lokasi = () => (
  <ResourceList
    title="Lokasi"
    subtitle="Ruang rapat, site proyek, dan link online untuk event"
    menu="lokasi"
    endpoint="/api/lokasi"
    deletable
    columns={[
      { header: 'Nama lokasi', key: 'nama_lokasi' },
      { header: 'Tipe', key: 'tipe', render: (r) => label(String(r.tipe)) },
      { header: 'Alamat', key: 'alamat' },
      { header: 'Kapasitas', key: 'kapasitas' },
      { header: 'Status', key: 'status', render: fmt.bool('status', 'Aktif', 'Nonaktif') },
    ]}
  />
)

export const JenisEvent = () => (
  <ResourceList
    title="Jenis Event"
    subtitle="Menentukan warna di kalender, durasi bawaan, dan kewajiban MoM"
    menu="jenis_event"
    endpoint="/api/jenis-event"
    deletable
    columns={[
      { header: 'Nama jenis', key: 'nama_jenis' },
      { header: 'Durasi bawaan', key: 'durasi_bawaan', render: (r) => (r.seharian ? 'Seharian' : r.durasi_bawaan ? `${r.durasi_bawaan} mnt` : '-') },
      { header: 'Wajib MoM', key: 'wajib_mom', render: fmt.bool('wajib_mom') },
      { header: 'Warna', key: 'warna', render: (r) => <span className="inline-block h-4 w-4 rounded" style={{ background: String(r.warna ?? '#ccc') }} /> },
      { header: 'Status', key: 'status', render: fmt.bool('status', 'Aktif', 'Nonaktif') },
    ]}
  />
)

export const Role = () => (
  <ResourceList
    title="Manajemen Role"
    subtitle="Atur role dan akses fitur"
    menu="manajemen_role"
    endpoint="/api/roles"
    deletable
    searchable={false}
    columns={[
      { header: 'Role', key: 'nama_role' },
      { header: 'Deskripsi', key: 'deskripsi' },
      { header: 'Pengguna', key: 'jumlah_pengguna' },
      { header: 'Sistem', key: 'is_sistem', render: fmt.bool('is_sistem') },
    ]}
  />
)

export const Mom = () => (
  <ResourceList
    title="Minutes of Meeting"
    subtitle="Catatan rapat, hanya bisa dilihat peserta yang diundang"
    menu="mom"
    endpoint="/api/mom"
    deletable
    columns={[
      { header: 'Meeting', key: 'judul_event' },
      { header: 'Tanggal', key: 'tanggal', render: fmt.tgl('tanggal') },
      { header: 'Waktu', key: 'jam_mulai', render: (r) => `${jam(r.jam_mulai as string)}–${jam(r.jam_selesai as string)}` },
      { header: 'Notulen', key: 'notulen_nama' },
      { header: 'Peserta', key: 'jumlah_peserta' },
      { header: 'Status', key: 'status', render: fmt.badge('status') },
    ]}
  />
)

export const Wfh = () => (
  <ResourceList
    title="Work From Home"
    subtitle="Riwayat laporan WFH dan status persetujuannya"
    menu="wfh"
    endpoint="/api/wfh"
    deletable
    searchable={false}
    columns={[
      { header: 'Tanggal', key: 'tanggal', render: (r) => tgl(r.tanggal as string) },
      { header: 'Jam', key: 'jam_mulai', render: (r) => `${jam(r.jam_mulai as string)}–${jam(r.jam_selesai as string)}` },
      { header: 'Lokasi kerja', key: 'lokasi_kerja' },
      { header: 'Status', key: 'status', render: fmt.badge('status') },
    ]}
  />
)

export function ProjectList() {
  const nav = useNavigate()
  return (
    <ResourceList
      title="Manajemen Project"
      subtitle="Pilih proyek untuk melihat fase, anggota, dan materi"
      menu="manajemen_project"
      endpoint="/api/proyek"
      onRowClick={(r) => nav(`/project/${r.id}`)}
      columns={[
        { header: 'Kode', key: 'kode_proyek' },
        { header: 'Nama proyek', key: 'nama_proyek' },
        { header: 'PIC', key: 'pic_nama' },
        { header: 'Progres', key: 'progres', render: (r) => `${r.progres ?? 0}%` },
        { header: 'Status', key: 'status', render: fmt.badge('status') },
      ]}
    />
  )
}
