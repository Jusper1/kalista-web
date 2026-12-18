import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { download, errorMessage, get, getList, send } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { useOptions } from '@/api/options'
import type { FieldDef } from '@/components/FormModal'
import { Badge, Button, ErrorBox, Field, Modal, Select, Spinner, Stat } from '@/components/ui'
import { jam, label, tgl } from '@/lib/format'
import ResourceList, { fmt } from './ResourceList'

/* ───────────── Data Karyawan ───────────── */

export function AturRole({ row, onClose }: { row: Record<string, unknown>; onClose: () => void }) {
  const qc = useQueryClient()
  const roles = useQuery({ queryKey: ['roles-all'], queryFn: () => getList<{ id: number; nama_role: string }>('/api/roles', { per_page: 100 }) })
  const tim = useOptions('tim')
  const [roleId, setRoleId] = useState(String(row.role_id ?? ''))
  const [timId, setTimId] = useState(String(row.tim_id ?? ''))
  const [err, setErr] = useState('')
  const [hasil, setHasil] = useState<string | null>(null)

  const m = useMutation({
    mutationFn: () =>
      send<{ password_sementara?: string }>('put', `/api/karyawan/${row.id}/role`, {
        role_id: Number(roleId),
        tim_id: timId ? Number(timId) : null,
      }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['resource', '/api/karyawan'] })
      qc.invalidateQueries({ queryKey: ['karyawan-tim'] })
      if (r.password_sementara) setHasil(r.password_sementara)
      else onClose()
    },
    onError: (e) => setErr(errorMessage(e)),
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    setErr('')
    m.mutate()
  }

  return (
    <Modal title={`Atur role · ${String(row.nama_karyawan)}`} onClose={onClose}>
      {hasil ? (
        <div className="space-y-3 text-sm">
          <p>Akun dibuat. Berikan password sementara ini ke karyawan (hanya tampil sekali):</p>
          <code className="block rounded bg-slate-100 p-3 text-base">{hasil}</code>
          <div className="flex justify-end"><Button onClick={onClose}>Selesai</Button></div>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          {err && <ErrorBox msg={err} />}
          <Field label="Role *">
            <Select value={roleId} onChange={(e) => setRoleId(e.target.value)} required>
              <option value="">— Pilih role —</option>
              {roles.data?.data.map((r) => <option key={r.id} value={r.id}>{r.nama_role}</option>)}
            </Select>
          </Field>
          <Field label="Tim">
            <Select value={timId} onChange={(e) => setTimId(e.target.value)}>
              <option value="">— Tanpa tim —</option>
              {tim.data?.map((t) => <option key={t.id} value={t.id}>{String(t.nama_tim)}</option>)}
            </Select>
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose}>Batal</Button>
            <Button disabled={m.isPending}>{m.isPending ? 'Menyimpan…' : 'Simpan'}</Button>
          </div>
        </form>
      )}
    </Modal>
  )
}

export function Karyawan() {
  const { can } = useAuth()
  const qc = useQueryClient()
  const [atur, setAtur] = useState<Record<string, unknown> | null>(null)
  const sinkron = useMutation({
    mutationFn: () => send('post', '/api/karyawan/sinkron'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['resource', '/api/karyawan'] })
      alert('Sinkronisasi selesai')
    },
    onError: (e) => alert(errorMessage(e)),
  })
  return (
    <>
      <ResourceList
        title="Data Karyawan"
        subtitle="Disinkronkan dari HRIS Marissa"
        menu="data_karyawan"
        endpoint="/api/karyawan"
        actions={
          can('data_karyawan', 'ubah') && (
            <Button variant="ghost" className="!text-brand" disabled={sinkron.isPending} onClick={() => sinkron.mutate()}>
              {sinkron.isPending ? 'Menyinkronkan…' : 'Sinkronkan sekarang'}
            </Button>
          )
        }
        rowActions={(r) =>
          can('data_karyawan', 'ubah') && r.status_kalista !== 'nonaktif' ? (
            <button className="text-xs text-brand hover:underline" onClick={() => setAtur(r)}>
              {r.user_id ? 'Atur role' : 'Buat akun'}
            </button>
          ) : null
        }
        columns={[
          { header: 'Nama', key: 'nama_karyawan' },
          { header: 'NIK', key: 'nik' },
          { header: 'Jabatan', key: 'jabatan' },
          { header: 'Divisi', key: 'divisi' },
          { header: 'Tim', key: 'nama_tim' },
          { header: 'Role', key: 'nama_role', render: (r) => (r.nama_role ? String(r.nama_role) : <Badge tone="sedang">Belum ada role</Badge>) },
          { header: 'Akun', key: 'user_id', render: (r) => (r.user_id ? 'Punya akun' : '—') },
        ]}
      />
      {atur && <AturRole row={atur} onClose={() => setAtur(null)} />}
    </>
  )
}

/* ───────────── Master data ───────────── */

const STATUS_PROYEK = ['draft', 'persiapan', 'berjalan', 'selesai', 'diarsipkan'].map((s) => ({ value: s, label: label(s) }))
const STATUS_AKTIF = [{ value: true, label: 'Aktif' }, { value: false, label: 'Nonaktif' }]

export function Proyek() {
  const users = useOptions('users')
  const fields: FieldDef[] = [
    { name: 'nama_proyek', label: 'Nama proyek', type: 'text', required: true },
    { name: 'klien_unit', label: 'Klien / unit', type: 'text' },
    { name: 'pic_id', label: 'Project manager (PIC)', type: 'select', options: (users.data ?? []).map((u) => ({ value: u.id, label: String(u.name) })) },
    { name: 'deskripsi', label: 'Deskripsi', type: 'textarea' },
    { name: 'tanggal_mulai', label: 'Mulai', type: 'date' },
    { name: 'tanggal_selesai', label: 'Target selesai', type: 'date' },
    { name: 'progres', label: 'Progres (%)', type: 'number', min: 0, max: 100 },
    { name: 'status', label: 'Status', type: 'select', options: STATUS_PROYEK, defaultValue: 'draft' },
  ]
  return (
    <ResourceList
      title="Proyek"
      subtitle="Daftar proyek yang dipakai di tugas, event, dan request invoice"
      menu="proyek"
      endpoint="/api/proyek"
      deletable
      form={{ fields, createLabel: 'Tambah Proyek', entity: 'proyek' }}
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
}

export function Lokasi() {
  const fields: FieldDef[] = [
    { name: 'nama_lokasi', label: 'Nama lokasi', type: 'text', required: true },
    {
      name: 'tipe', label: 'Tipe', type: 'select', required: true, defaultValue: 'ruang_rapat',
      options: ['ruang_rapat', 'ruang_acara', 'site_proyek', 'online'].map((t) => ({ value: t, label: label(t) })),
    },
    { name: 'alamat', label: 'Alamat / link', type: 'text' },
    { name: 'kapasitas', label: 'Kapasitas', type: 'number', min: 0 },
    { name: 'fasilitas', label: 'Fasilitas', type: 'text', placeholder: 'TV, whiteboard, video conference' },
    { name: 'status', label: 'Status', type: 'select', options: STATUS_AKTIF, defaultValue: true },
  ]
  return (
    <ResourceList
      title="Lokasi"
      subtitle="Ruang rapat, site proyek, dan link online untuk event"
      menu="lokasi"
      endpoint="/api/lokasi"
      deletable
      form={{ fields, createLabel: 'Tambah Lokasi', entity: 'lokasi' }}
      columns={[
        { header: 'Nama lokasi', key: 'nama_lokasi' },
        { header: 'Tipe', key: 'tipe', render: (r) => label(String(r.tipe)) },
        { header: 'Alamat', key: 'alamat' },
        { header: 'Kapasitas', key: 'kapasitas' },
        { header: 'Fasilitas', key: 'fasilitas' },
        { header: 'Status', key: 'status', render: fmt.bool('status', 'Aktif', 'Nonaktif') },
      ]}
    />
  )
}

export function JenisEvent() {
  const fields: FieldDef[] = [
    { name: 'nama_jenis', label: 'Nama jenis event', type: 'text', required: true },
    { name: 'durasi_bawaan', label: 'Durasi bawaan (menit)', type: 'number', min: 1 },
    { name: 'seharian', label: 'Event seharian', type: 'checkbox' },
    { name: 'wajib_mom', label: 'Wajib membuat MoM', type: 'checkbox' },
    { name: 'warna', label: 'Warna di kalender', type: 'color', defaultValue: '#00797e' },
    { name: 'status', label: 'Status', type: 'select', options: STATUS_AKTIF, defaultValue: true },
  ]
  return (
    <ResourceList
      title="Jenis Event"
      subtitle="Menentukan warna di kalender, durasi bawaan, dan kewajiban MoM"
      menu="jenis_event"
      endpoint="/api/jenis-event"
      deletable
      form={{ fields, createLabel: 'Tambah Jenis Event', entity: 'jenis event' }}
      columns={[
        { header: 'Nama jenis', key: 'nama_jenis' },
        { header: 'Durasi bawaan', key: 'durasi_bawaan', render: (r) => (r.seharian ? 'Seharian' : r.durasi_bawaan ? `${r.durasi_bawaan} mnt` : '-') },
        { header: 'Wajib MoM', key: 'wajib_mom', render: fmt.bool('wajib_mom') },
        { header: 'Warna', key: 'warna', render: (r) => <span className="inline-block h-4 w-4 rounded" style={{ background: String(r.warna ?? '#ccc') }} /> },
        { header: 'Status', key: 'status', render: fmt.bool('status', 'Aktif', 'Nonaktif') },
      ]}
    />
  )
}

/* ───────────── Manajemen Role ───────────── */

interface AksesRow { kode_menu: string; nama_menu: string; grup: string; lihat: boolean; buat: boolean; ubah: boolean; hapus: boolean }
const AKSI = ['lihat', 'buat', 'ubah', 'hapus'] as const

function AturAkses({ role, onClose }: { role: Record<string, unknown>; onClose: () => void }) {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['role', role.id], queryFn: () => get<{ akses: AksesRow[] }>(`/api/roles/${role.id}`) })
  const [edit, setEdit] = useState<AksesRow[] | null>(null)
  const rows = edit ?? q.data?.akses ?? []
  const toggle = (kode: string, a: (typeof AKSI)[number]) =>
    setEdit(rows.map((r) => (r.kode_menu === kode ? { ...r, [a]: !r[a], ...(a !== 'lihat' && !r[a] ? { lihat: true } : {}) } : r)))
  const simpan = useMutation({
    mutationFn: () =>
      send('put', `/api/roles/${role.id}/akses`, {
        akses: rows.map(({ kode_menu, lihat, buat, ubah, hapus }) => ({ kode_menu, lihat, buat, ubah, hapus })),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['role', role.id] })
      onClose()
    },
    onError: (e) => alert(errorMessage(e)),
  })

  return (
    <Modal title={`Akses role · ${String(role.nama_role)}`} onClose={onClose} wide>
      {q.isLoading && <Spinner />}
      {q.isError && <ErrorBox msg={errorMessage(q.error)} />}
      {rows.length > 0 && (
        <>
          <div className="max-h-96 overflow-y-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-slate-50 text-slate-500">
                <tr><th className="px-3 py-2">Menu</th>{AKSI.map((a) => <th key={a} className="px-3 py-2 text-center">{label(a)}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.kode_menu} className="border-t">
                    <td className="px-3 py-2">{r.nama_menu} <span className="text-xs text-slate-400">· {r.grup}</span></td>
                    {AKSI.map((a) => (
                      <td key={a} className="px-3 py-2 text-center">
                        <input type="checkbox" checked={r[a]} onChange={() => toggle(r.kode_menu, a)} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>Batal</Button>
            <Button disabled={simpan.isPending || !edit} onClick={() => simpan.mutate()}>{simpan.isPending ? 'Menyimpan…' : 'Simpan akses'}</Button>
          </div>
        </>
      )}
    </Modal>
  )
}

export function Role() {
  const { can } = useAuth()
  const [akses, setAkses] = useState<Record<string, unknown> | null>(null)
  const fields: FieldDef[] = [
    { name: 'nama_role', label: 'Nama role', type: 'text', required: true },
    { name: 'deskripsi', label: 'Deskripsi', type: 'textarea' },
  ]
  return (
    <>
      <ResourceList
        title="Manajemen Role"
        subtitle="Atur role dan akses fitur, khusus Super Admin"
        menu="manajemen_role"
        endpoint="/api/roles"
        deletable
        searchable={false}
        form={{ fields, createLabel: 'Buat Role', entity: 'role' }}
        rowActions={(r) =>
          can('manajemen_role', 'ubah') && (
            <button className="text-xs text-brand hover:underline" onClick={() => setAkses(r)}>Atur akses</button>
          )
        }
        columns={[
          { header: 'Role', key: 'nama_role' },
          { header: 'Deskripsi', key: 'deskripsi' },
          { header: 'Pengguna', key: 'jumlah_pengguna' },
          { header: 'Sistem', key: 'is_sistem', render: fmt.bool('is_sistem') },
        ]}
      />
      {akses && <AturAkses role={akses} onClose={() => setAkses(null)} />}
    </>
  )
}

/* ───────────── MoM dan WFH ───────────── */

export function Mom() {
  const nav = useNavigate()
  const { can } = useAuth()
  const summary = useQuery({ queryKey: ['mom-ui-summary'], queryFn: () => getList<Record<string, unknown>>('/api/mom', { per_page: 100 }) })
  const records = summary.data?.data ?? []
  const shared = records.filter((r) => r.status !== 'draft').length
  const drafts = records.filter((r) => r.status === 'draft').length
  const people = records.reduce((sum, r) => sum + Number(r.jumlah_peserta ?? 0), 0)
  return (
    <div className="mom-page mom-list space-y-4">
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Stat label="Total Minutes of Meeting" value={summary.isLoading ? '–' : records.length} icon="calendar" />
      <Stat label="MoM Draft" value={summary.isLoading ? '–' : drafts} icon="fileText" />
      <Stat label="MoM Dibagikan" value={summary.isLoading ? '–' : shared} icon="checkCircle" />
      <Stat label="Total Peserta" value={summary.isLoading ? '–' : people} icon="users" />
    </div>
    <ResourceList
      title="Minutes of Meeting"
      subtitle="Catatan rapat tim IT KUT, hanya bisa dilihat peserta yang diundang"
      menu="mom"
      endpoint="/api/mom"
      deletable
      actions={can('mom', 'buat') && <Button variant="ghost" className="!text-brand" onClick={() => nav('/mom/baru')}>+ Buat MoM</Button>}
      onRowClick={(r) => nav(`/mom/${r.id}`)}
      rowActions={(r) => (
        <>
          <button className="text-xs text-brand hover:underline" onClick={() => nav(`/mom/${r.id}`)}>Detail</button>
          {r.status === 'draft' && can('mom', 'ubah') && (
            <button className="text-xs text-brand hover:underline" onClick={() => nav(`/mom/${r.id}/ubah`)}>Ubah</button>
          )}
          <button className="text-xs text-brand hover:underline" onClick={() => download(`/api/mom/${r.id}/download`, `mom-${r.id}.docx`).catch((e) => alert(errorMessage(e)))}>
            Unduh
          </button>
        </>
      )}
      columns={[
        { header: 'Meeting', key: 'judul_event' },
        { header: 'Tanggal', key: 'tanggal', render: fmt.tgl('tanggal') },
        { header: 'Waktu', key: 'jam_mulai', render: (r) => `${jam(r.jam_mulai as string)}–${jam(r.jam_selesai as string)}` },
        { header: 'Notulen', key: 'notulen_nama' },
        { header: 'Peserta', key: 'jumlah_peserta' },
        { header: 'Status', key: 'status', render: fmt.badge('status') },
      ]}
    />
    </div>
  )
}

export function Wfh() {
  const nav = useNavigate()
  const { can } = useAuth()
  return (
    <ResourceList
      title="Work From Home"
      subtitle="Riwayat laporan WFH dan status persetujuannya"
      menu="wfh"
      endpoint="/api/wfh"
      deletable
      searchable={false}
      actions={can('wfh', 'buat') && <Button variant="ghost" className="!text-brand" onClick={() => nav('/wfh/baru')}>+ Buat Form WFH</Button>}
      columns={[
        { header: 'Tanggal', key: 'tanggal', render: (r) => tgl(r.tanggal as string) },
        { header: 'Jam', key: 'jam_mulai', render: (r) => `${jam(r.jam_mulai as string)}–${jam(r.jam_selesai as string)}` },
        { header: 'Lokasi kerja', key: 'lokasi_kerja' },
        { header: 'Status', key: 'status', render: fmt.badge('status') },
      ]}
    />
  )
}