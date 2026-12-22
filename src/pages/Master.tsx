import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage, get, getList, send } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { useOptions } from '@/api/options'
import { Icon } from '@/components/icons'
import type { IconName } from '@/components/icons'
import { Avatar, Badge, Button, Card, Empty, ErrorBox, Field, HeaderIconButton, Input, Modal, Notice, PageHeader, Pagination, SearchInput, Select, Spinner, Stat, Textarea, Toggle } from '@/components/ui'
import { label, tgl, tglJam, tglPanjang } from '@/lib/format'

type Row = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
type Params = Record<string, string | number>
type Opt = [value: string | number, text: string]

const useList = (url: string, params: Params = {}) =>
  useQuery({ queryKey: ['resource', url, params], queryFn: () => getList<Row>(url, params), placeholderData: keepPreviousData })
const useTotal = (url: string, params: Params = {}) => useList(url, { ...params, per_page: 1 }).data?.meta?.total ?? '–'
const useRefresh = () => {
  const qc = useQueryClient()
  return () => qc.invalidateQueries()
}
const options = (list: Opt[]) => list.map(([v, t]) => <option key={v} value={v}>{t}</option>)
const status = (on: unknown) => <Badge tone={on ? 'tersedia' : 'draft'} dot>{on ? 'Aktif' : 'Nonaktif'}</Badge>
const person = (nama?: string, sub?: string) =>
  nama ? <span className="flex items-center gap-2.5"><Avatar nama={nama} /><span><span className="block text-slate-800">{nama}</span>{sub && <span className="block text-xs text-slate-500">{sub}</span>}</span></span> : '-'
const two = (a: string, b?: string) => <><span className="block text-slate-800">{a}</span><span className="block text-xs text-slate-500">{b}</span></>

function Header({ title, subtitle, action }: { title: string; subtitle: string; action?: ReactNode }) {
  const refresh = useRefresh()
  return <PageHeader title={title} subtitle={`${subtitle} · ${tglPanjang()}`} actions={<><HeaderIconButton icon="refresh" label="Muat ulang" onClick={refresh} />{action}</>} />
}

const Stats = ({ items }: { items: [string, ReactNode, IconName][] }) => (
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{items.map(([l, v, i]) => <Stat key={l} label={l} value={v} icon={i} />)}</div>
)

function Table({ title, noun, cari, filter, list, columns, onPage, onSearch, notice }: {
  title: string; noun: string; cari: string; filter: ReactNode; list: ReturnType<typeof useList>
  columns: [string, (r: Row) => ReactNode][]; onPage: (p: number) => void; onSearch: (q: string) => void; notice?: string
}) {
  const rows = list.data?.data ?? []
  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-medium">{title}</h2>
        <div className="flex flex-wrap gap-2"><SearchInput className="w-64" placeholder={cari} onChange={(e) => onSearch(e.target.value)} />{filter}</div>
      </div>
      {notice && <div className="mb-3"><Notice icon="alertCircle">{notice}</Notice></div>}
      {list.isLoading ? <Spinner /> : list.isError ? <ErrorBox msg={errorMessage(list.error)} /> : !rows.length ? <Empty /> : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-xs text-slate-500"><tr>{columns.map(([h]) => <th key={h} className="px-3 py-2.5 font-medium">{h}</th>)}</tr></thead>
            <tbody>{rows.map((r) => <tr key={r.id} className="border-b border-slate-100">{columns.map(([h, f]) => <td key={h} className="px-3 py-3.5">{f(r)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )}
      <Pagination meta={list.data?.meta} onPage={onPage} unit={noun} />
    </Card>
  )
}

function Dialog({ title, subtitle, submit, danger, onSubmit, onClose, children }: {
  title: string; subtitle?: string; submit: string; danger?: boolean; onSubmit: () => Promise<unknown>; onClose: () => void; children: ReactNode
}) {
  const m = useMutation({ mutationFn: onSubmit })
  const go = (e: FormEvent) => { e.preventDefault(); m.mutate() }
  return (
    <Modal title={title} subtitle={subtitle} onClose={onClose}>
      <form onSubmit={go} className="space-y-4">
        {m.isError && <ErrorBox msg={errorMessage(m.error)} />}
        {children}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Button type="button" variant="ghost" onClick={onClose}>Batal</Button>
          <Button variant={danger ? 'danger' : 'primary'} disabled={m.isPending}>{m.isPending ? 'Memproses…' : submit}</Button>
        </div>
      </form>
    </Modal>
  )
}

/* ── Proyek, Lokasi, Jenis Event ── */

interface F { name: string; label: string; type?: 'number' | 'date' | 'color' | 'area' | 'bool'; options?: Opt[]; full?: boolean; req?: boolean; init?: unknown }

function Crud({ menu, url, noun, title, subtitle, hint, nameKey, fields, stats, filter, columns }: {
  menu: string; url: string; noun: string; title: string; subtitle: string; hint: string; nameKey: string
  fields: F[]; stats: [string, ReactNode, IconName][]; filter: { param: string; all: string; options: Opt[] }; columns: [string, (r: Row) => ReactNode][]
}) {
  const { can } = useAuth()
  const refresh = useRefresh()
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const [fv, setFv] = useState('')
  const [form, setForm] = useState<Row | null>(null)
  const [del, setDel] = useState<Row | null>(null)
  const list = useList(url, { page, q, [filter.param]: fv })
  const open = (r?: Row) => setForm(r ? { ...r } : Object.fromEntries(fields.map((f) => [f.name, f.init ?? (f.type === 'bool' ? false : '')])))
  const set = (k: string, v: unknown) => setForm((p) => ({ ...p, [k]: v }))

  const save = async () => {
    const body: Row = { id: form!.id }
    for (const f of fields) {
      const v = form![f.name]
      if (f.type === 'bool' || f.name === 'status' && typeof f.init === 'boolean') body[f.name] = String(v) === 'true'
      else if (v === '' || v == null) body[f.name] = null
      else body[f.name] = f.type === 'number' || f.name === 'pic_id' ? Number(v) : v
    }
    if (form!.progres != null) body.progres = form!.progres // jangan hilang saat diubah
    await send(body.id ? 'put' : 'post', body.id ? `${url}/${body.id}` : url, body)
    refresh(); setForm(null)
  }

  return (
    <div className="space-y-4">
      <Header title={title} subtitle={subtitle} action={can(menu, 'buat') && <Button variant="light" onClick={() => open()}><Icon name="plusCircle" size={16} />Tambah {title}</Button>} />
      <Stats items={stats} />
      <Table title={`Daftar ${noun}`} noun={noun} cari={`Cari ${noun}…`} list={list} onPage={setPage} onSearch={(v) => { setQ(v); setPage(1) }}
        filter={<Select className="!w-44" value={fv} onChange={(e) => { setFv(e.target.value); setPage(1) }}><option value="">{filter.all}</option>{options(filter.options)}</Select>}
        columns={[...columns, ['Aksi', (r) => (
          <span className="flex gap-3 text-slate-500">
            {can(menu, 'ubah') && <button aria-label="Ubah" title="Ubah" onClick={() => open(r)}><Icon name="edit" size={16} /></button>}
            {can(menu, 'hapus') && <button aria-label="Hapus" title="Hapus" onClick={() => setDel(r)}><Icon name="trash" size={16} /></button>}
          </span>
        )]]} />
      {form && (
        <Dialog title={`${form.id ? 'Ubah' : 'Tambah'} ${noun}`} subtitle={hint} submit={`Simpan ${noun}`} onSubmit={save} onClose={() => setForm(null)}>
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map((f) => {
              const p = { value: String(form[f.name] ?? ''), required: f.req, onChange: (e: { target: { value: string } }) => set(f.name, e.target.value) }
              const opts: Opt[] | undefined = f.type === 'bool' ? [['false', 'Tidak'], ['true', 'Ya']] : f.options
              return (
                <div key={f.name} className={f.full ? 'sm:col-span-2' : ''}>
                  <Field label={f.label}>
                    {opts ? <Select {...p}>{!f.req && f.type !== 'bool' && <option value="">Pilih</option>}{options(opts)}</Select>
                      : f.type === 'area' ? <Textarea rows={3} {...p} />
                      : <Input type={f.type ?? 'text'} {...p} className={f.type === 'color' ? 'h-11' : ''} />}
                  </Field>
                </div>
              )
            })}
          </div>
        </Dialog>
      )}
      {del && (
        <Dialog title={`Hapus ${noun} ${del[nameKey]}?`} subtitle="Data yang dihapus tidak bisa dipilih lagi" submit={`Hapus ${noun}`} danger
          onClose={() => setDel(null)} onSubmit={async () => { await send('delete', `${url}/${del.id}`); refresh(); setDel(null) }}>
          {del.dipakai > 0 && <Notice tone="warning" icon="alertTriangle">Masih dipakai {del.dipakai} event. Nonaktifkan saja lewat tombol ubah.</Notice>}
        </Dialog>
      )}
    </div>
  )
}

const STATUS_PROYEK: Opt[] = ['draft', 'persiapan', 'berjalan', 'selesai', 'diarsipkan'].map((s) => [s, label(s)])
const AKTIF: Opt[] = [['true', 'Aktif'], ['false', 'Nonaktif']]
const FILTER_AKTIF: Opt[] = [['aktif', 'Aktif'], ['nonaktif', 'Nonaktif']]
const TIPE: Opt[] = ['ruang_rapat', 'ruang_acara', 'site_proyek', 'online'].map((s) => [s, label(s)])

export function Proyek() {
  const url = '/api/proyek'
  const users = useOptions('users')
  return <Crud menu="proyek" url={url} noun="proyek" title="Proyek" nameKey="nama_proyek"
    subtitle="Daftar proyek yang dipakai di tugas, event, dan request invoice" hint="Kode proyek dibuat otomatis"
    stats={[['Total Proyek', useTotal(url), 'briefcase'], ['Berjalan', useTotal(url, { status: 'berjalan' }), 'loader'], ['Selesai', useTotal(url, { status: 'selesai' }), 'checkCircle'], ['Disiapkan', useTotal(url, { status: 'persiapan' }), 'folder']]}
    filter={{ param: 'status', all: 'Semua status', options: STATUS_PROYEK }}
    fields={[
      { name: 'nama_proyek', label: 'Nama proyek', req: true, full: true },
      { name: 'klien_unit', label: 'Klien atau unit', full: true },
      { name: 'pic_id', label: 'PIC', options: (users.data ?? []).map((u) => [u.id, String(u.name)]) },
      { name: 'status', label: 'Status', options: STATUS_PROYEK, req: true, init: 'persiapan' },
      { name: 'tanggal_mulai', label: 'Mulai', type: 'date' }, { name: 'tanggal_selesai', label: 'Selesai', type: 'date' },
      { name: 'deskripsi', label: 'Deskripsi', type: 'area', full: true },
    ]}
    columns={[['Kode', (r) => r.kode_proyek], ['Nama proyek', (r) => two(r.nama_proyek, r.klien_unit)], ['PIC', (r) => person(r.pic_nama)],
      ['Periode', (r) => `${tgl(r.tanggal_mulai)} sampai ${tgl(r.tanggal_selesai)}`], ['Status', (r) => <Badge tone={r.status} dot>{label(r.status)}</Badge>]]} />
}

export function Lokasi() {
  const url = '/api/lokasi'
  return <Crud menu="lokasi" url={url} noun="lokasi" title="Lokasi" nameKey="nama_lokasi"
    subtitle="Ruang rapat, site proyek, dan link online untuk event" hint="Lokasi dipakai saat membuat event dan meeting"
    stats={[['Total Lokasi', useTotal(url), 'map'], ['Ruang Rapat', useTotal(url, { tipe: 'ruang_rapat' }), 'users'], ['Site Proyek', useTotal(url, { tipe: 'site_proyek' }), 'briefcase'], ['Online', useTotal(url, { tipe: 'online' }), 'globe']]}
    filter={{ param: 'tipe', all: 'Semua tipe', options: TIPE }}
    fields={[
      { name: 'nama_lokasi', label: 'Nama lokasi', req: true, full: true },
      { name: 'tipe', label: 'Tipe', options: TIPE, req: true, init: 'ruang_rapat' }, { name: 'kapasitas', label: 'Kapasitas', type: 'number' },
      { name: 'alamat', label: 'Gedung, alamat, atau link', full: true }, { name: 'fasilitas', label: 'Fasilitas', full: true },
      { name: 'status', label: 'Status', options: AKTIF, req: true, init: true },
    ]}
    columns={[['Nama lokasi', (r) => two(r.nama_lokasi, r.alamat)], ['Tipe', (r) => label(r.tipe)], ['Kapasitas', (r) => (r.kapasitas ? `${r.kapasitas} orang` : '-')],
      ['Fasilitas', (r) => r.fasilitas ?? '-'], ['Status', (r) => status(r.status)]]} />
}

export function JenisEvent() {
  const url = '/api/jenis-event'
  const all = useList(url, { per_page: 100 }).data?.data ?? []
  return <Crud menu="jenis_event" url={url} noun="jenis event" title="Jenis Event" nameKey="nama_jenis"
    subtitle="Menentukan warna di kalender, durasi bawaan, dan kewajiban MoM" hint="Jenis event menentukan durasi bawaan dan kewajiban MoM"
    stats={[['Total Jenis', all.length, 'grid'], ['Wajib MoM', all.filter((r) => r.wajib_mom).length, 'fileText'], ['Total Event', all.reduce((n, r) => n + r.dipakai, 0), 'calendar'], ['Nonaktif', all.filter((r) => !r.status).length, 'eye']]}
    filter={{ param: 'status', all: 'Semua status', options: FILTER_AKTIF }}
    fields={[
      { name: 'nama_jenis', label: 'Nama jenis', req: true, full: true },
      { name: 'durasi_bawaan', label: 'Durasi bawaan (menit)', type: 'number' }, { name: 'warna', label: 'Warna di kalender', type: 'color', init: '#00797e' },
      { name: 'wajib_mom', label: 'Wajib MoM', type: 'bool' }, { name: 'seharian', label: 'Seharian', type: 'bool' },
      { name: 'status', label: 'Status', options: AKTIF, req: true, init: true },
    ]}
    columns={[['Nama jenis', (r) => <span className="flex items-center gap-2 text-slate-800"><span className="h-3 w-3 rounded-sm" style={{ background: r.warna ?? '#cbd5e1' }} />{r.nama_jenis}</span>],
      ['Durasi bawaan', (r) => (r.seharian ? 'Seharian' : `${r.durasi_bawaan} menit`)], ['Wajib MoM', (r) => (r.wajib_mom ? <Badge tone="berjalan" dot>Wajib</Badge> : 'Tidak')],
      ['Dipakai', (r) => `${r.dipakai} event`], ['Status', (r) => status(r.status)]]} />
}

/* ── Data Karyawan ── */

export function Karyawan() {
  const { can } = useAuth()
  const refresh = useRefresh()
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const [divisi, setDivisi] = useState('')
  const [atur, setAtur] = useState<Row | null>(null)
  const [pw, setPw] = useState('')
  const list = useList('/api/karyawan', { page, q, divisi })
  const sum = useQuery({ queryKey: ['karyawan-ringkasan'], queryFn: () => get<Row>('/api/karyawan/ringkasan') }).data
  const divs = useQuery({ queryKey: ['karyawan-divisi'], queryFn: () => get<string[]>('/api/karyawan/divisi') }).data ?? []
  const roles = useList('/api/roles').data?.data ?? []
  const tim = useOptions('tim').data ?? []
  const sync = useMutation({ mutationFn: () => send('post', '/api/karyawan/sinkron'), onSuccess: refresh })
  const roleOpts: Opt[] = roles.map((r) => [r.id, r.nama_role])

  return (
    <div className="space-y-4">
      <Header title="Data Karyawan" subtitle={`Disinkronkan dari HRIS Marissa, terakhir ${tglJam(sum?.terakhir_sinkron)}`}
        action={can('data_karyawan', 'ubah') && <Button variant="light" disabled={sync.isPending} onClick={() => sync.mutate()}>{sync.isPending ? 'Menyinkronkan…' : 'Sinkronkan sekarang'}</Button>} />
      {sync.isError && <ErrorBox msg={errorMessage(sync.error)} />}
      <Stats items={[['Total Karyawan', sum?.total ?? '–', 'users'], ['Punya Akun Kalista', sum?.punya_akun ?? '–', 'userCheck'], ['Belum Ada Role', sum?.belum_ada_role ?? '–', 'userCircle'], ['Gagal Sinkron', sum?.gagal_sinkron ?? '–', 'refresh']]} />
      <Table title="Daftar karyawan" noun="karyawan" cari="Cari nama atau NIK…" list={list} onPage={setPage} onSearch={(v) => { setQ(v); setPage(1) }}
        notice="Nama, jabatan, divisi, dan atasan mengikuti Marissa dan tidak bisa diubah di sini. Yang diatur di Kalista hanya role."
        filter={<Select className="!w-44" value={divisi} onChange={(e) => { setDivisi(e.target.value); setPage(1) }}><option value="">Semua divisi</option>{options(divs.map((d) => [d, d]))}</Select>}
        columns={[['Karyawan', (r) => person(r.nama_karyawan, r.email)], ['NIK', (r) => r.nik], ['Jabatan', (r) => r.jabatan ?? '-'], ['Divisi', (r) => r.divisi ?? '-'], ['Atasan', (r) => r.atasan_nama ?? '-'],
          ['Role Kalista', (r) => (
            <Select aria-label={`Role ${r.nama_karyawan}`} className="!w-40 !py-1.5" value={r.role_id ?? ''} disabled={!can('data_karyawan', 'ubah') || r.status_kalista === 'nonaktif'}
              onChange={(e) => setAtur({ ...r, role_id: e.target.value })}>
              <option value="" disabled>Pilih role</option>{options(roleOpts)}
            </Select>
          )],
          ['Status', (r) => <Badge dot tone={r.status_kalista === 'aktif' ? 'tersedia' : r.status_kalista === 'perlu_role' ? 'sedang' : 'draft'}>{label(r.status_kalista)}</Badge>]]} />
      {atur && (
        <Dialog title="Ubah role karyawan" subtitle={`${atur.nama_karyawan}, ${atur.nik}`} submit="Simpan" onClose={() => setAtur(null)}
          onSubmit={async () => {
            const res = await send<Row>('put', `/api/karyawan/${atur.id}/role`, { role_id: Number(atur.role_id), tim_id: atur.tim_id ? Number(atur.tim_id) : null })
            refresh(); setAtur(null); setPw(res.password_sementara ?? '')
          }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Role Kalista"><Select required value={atur.role_id} onChange={(e) => setAtur({ ...atur, role_id: e.target.value })}>{options(roleOpts)}</Select></Field>
            <Field label="Tim"><Select value={atur.tim_id ?? ''} onChange={(e) => setAtur({ ...atur, tim_id: e.target.value })}><option value="">Pilih tim</option>{options(tim.map((t) => [t.id, String(t.nama_tim)]))}</Select></Field>
          </div>
        </Dialog>
      )}
      {pw && <Modal title="Akun dibuat" subtitle="Password sementara ini hanya tampil sekali" onClose={() => setPw('')}><code className="block rounded-lg bg-slate-100 p-3">{pw}</code></Modal>}
    </div>
  )
}

/* ── Manajemen Role ── */

const AKSI = ['lihat', 'buat', 'ubah', 'hapus'] as const
// ponytail: aturan aksi per menu disimpulkan dari desain; pindahkan ke master_menu bila perlu diatur dari database
const tersedia = (kode: string, a: string) => a === 'lihat' || (kode.startsWith('analitik') ? false : kode === 'profil' ? a === 'ubah' : true)

function Akses({ id, onDeleted }: { id: number; onDeleted: () => void }) {
  const { can } = useAuth()
  const refresh = useRefresh()
  const [draft, setDraft] = useState<Row | null>(null)
  const [del, setDel] = useState(false)
  const q = useQuery({ queryKey: ['role', id], queryFn: () => get<Row>(`/api/roles/${id}`) })
  const save = useMutation({
    mutationFn: async (d: Row) => {
      await send('put', `/api/roles/${id}`, { nama_role: d.nama_role, deskripsi: d.deskripsi })
      if (!d.is_sistem) await send('put', `/api/roles/${id}/akses`, { akses: d.akses })
    },
    onSuccess: async () => { await refresh(); setDraft(null) },
  })
  const d = draft ?? q.data
  if (!d) return <Card>{q.isError ? <ErrorBox msg={errorMessage(q.error)} /> : <Spinner />}</Card>
  const edit = can('manajemen_role', 'ubah')
  const locked = !edit || d.is_sistem
  const patch = (kode: string, p: Row) => setDraft({ ...d, akses: d.akses.map((m: Row) => (m.kode_menu === kode ? { ...m, ...p } : m)) })
  const all = (v: boolean, kode: string) => Object.fromEntries(AKSI.map((a) => [a, v && tersedia(kode, a)]))

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Hak Akses Role: {d.nama_role}</h2>
        <div className="flex gap-2">
          {can('manajemen_role', 'hapus') && !d.is_sistem && <Button variant="ghost" onClick={() => setDel(true)}>Hapus role</Button>}
          <Button variant="ghost" disabled={!draft} onClick={() => setDraft(null)}>Batal</Button>
          <Button disabled={!draft || !edit || save.isPending} onClick={() => save.mutate(d)}>{save.isPending ? 'Menyimpan…' : 'Simpan Perubahan'}</Button>
        </div>
      </div>
      {save.isError && <ErrorBox msg={errorMessage(save.error)} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nama Role"><Input value={d.nama_role} disabled={locked} onChange={(e) => setDraft({ ...d, nama_role: e.target.value })} /></Field>
        <Field label="Deskripsi"><Input value={d.deskripsi ?? ''} disabled={!edit} onChange={(e) => setDraft({ ...d, deskripsi: e.target.value })} /></Field>
      </div>
      <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-3 text-[13px]">
        <span>{d.jumlah_pengguna} pengguna memakai role ini</span><Link to="/karyawan" className="font-medium text-brand">Kelola Pengguna</Link>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="bg-slate-50 text-slate-500"><tr><th className="px-3 py-2.5">Menu</th>{AKSI.map((a) => <th key={a} className="w-20 text-center">{label(a)}</th>)}</tr></thead>
          {[...new Set<string>(d.akses.map((m: Row) => m.grup))].map((g) => (
            <tbody key={g}>
              <tr><th colSpan={5} className="px-3 pb-1 pt-4 text-xs font-semibold text-brand">{label(g)}</th></tr>
              {d.akses.filter((m: Row) => m.grup === g).map((m: Row) => (
                <tr key={m.kode_menu} className="border-b border-slate-100">
                  <td className="px-3 py-2">
                    <span className={`flex items-center gap-2.5 ${locked ? 'pointer-events-none opacity-60' : ''}`}>
                      <Toggle label={m.nama_menu} checked={m.lihat} onChange={(v) => patch(m.kode_menu, v ? { lihat: true } : all(false, m.kode_menu))} />{m.nama_menu}
                    </span>
                  </td>
                  {AKSI.map((a) => (
                    <td key={a} className="text-center">
                      <input type="checkbox" className="h-4 w-4 accent-brand" aria-label={`${label(a)} ${m.nama_menu}`} checked={m[a]} disabled={locked || !tersedia(m.kode_menu, a)}
                        onChange={(e) => patch(m.kode_menu, a === 'lihat' && !e.target.checked ? all(false, m.kode_menu) : { [a]: e.target.checked, ...(e.target.checked && { lihat: true }) })} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      <Notice icon="alertCircle">Menu yang dimatikan tidak tampil di sidebar. Perubahan berlaku saat pengguna login berikutnya.</Notice>
      {del && (
        <Dialog title={`Hapus role ${d.nama_role}?`} submit="Hapus role" danger onClose={() => setDel(false)}
          onSubmit={async () => { await send('delete', `/api/roles/${id}`); onDeleted(); refresh() }}>
          <p className="text-sm">Role yang masih dipakai pengguna tidak bisa dihapus.</p>
        </Dialog>
      )}
    </Card>
  )
}

export function Role() {
  const { can } = useAuth()
  const refresh = useRefresh()
  const [sel, setSel] = useState<number | null>(null)
  const [q, setQ] = useState('')
  const [form, setForm] = useState<{ nama_role: string; deskripsi: string; salin: string } | null>(null)
  const roles = useList('/api/roles').data?.data ?? []
  const id = sel ?? roles[0]?.id

  const create = async () => {
    const { salin, ...body } = form!
    const baru = await send<Row>('post', '/api/roles', body)
    if (salin) {
      const src = await get<Row>(`/api/roles/${salin}`)
      await send('put', `/api/roles/${baru.id}/akses`, { akses: src.akses })
    }
    await refresh(); setSel(baru.id); setForm(null)
  }

  return (
    <div className="space-y-4">
      <Header title="Manajemen Role" subtitle="Atur role dan akses fitur, khusus Super Admin"
        action={can('manajemen_role', 'buat') && <Button variant="light" onClick={() => setForm({ nama_role: '', deskripsi: '', salin: '' })}><Icon name="plusCircle" size={16} />Buat Role</Button>} />
      <div className="grid items-start gap-4 lg:grid-cols-[280px_1fr]">
        <Card className="space-y-2">
          <div className="flex justify-between text-sm"><h2 className="font-medium">Daftar Role</h2><span className="text-xs text-slate-500">{roles.length} role</span></div>
          <SearchInput placeholder="Cari role…" onChange={(e) => setQ(e.target.value.toLowerCase())} />
          {roles.filter((r) => r.nama_role.toLowerCase().includes(q)).map((r) => (
            <button key={r.id} onClick={() => setSel(r.id)} aria-pressed={r.id === id}
              className={`flex w-full items-center gap-3 rounded-lg border p-2.5 text-left ${r.id === id ? 'border-brand bg-brand-soft' : 'border-transparent hover:bg-slate-50'}`}>
              <Icon name="shield" size={18} className="text-brand" />
              <span className="min-w-0 flex-1 text-[13px]"><span className="font-medium">{r.nama_role}</span> {r.is_sistem && <Badge>Sistem</Badge>}<span className="block truncate text-xs text-slate-500">{r.deskripsi}</span></span>
              <span className="flex items-center gap-1 text-xs text-slate-500"><Icon name="users" size={14} />{r.jumlah_pengguna}</span>
            </button>
          ))}
        </Card>
        {id && <Akses key={id} id={id} onDeleted={() => setSel(null)} />}
      </div>
      {form && (
        <Dialog title="Buat role" subtitle="Role baru muncul di daftar dan bisa diatur hak aksesnya" submit="Buat role" onSubmit={create} onClose={() => setForm(null)}>
          <Field label="Nama role"><Input required value={form.nama_role} onChange={(e) => setForm({ ...form, nama_role: e.target.value })} /></Field>
          <Field label="Deskripsi"><Textarea rows={3} value={form.deskripsi} onChange={(e) => setForm({ ...form, deskripsi: e.target.value })} /></Field>
          <Field label="Salin hak akses dari">
            <Select value={form.salin} onChange={(e) => setForm({ ...form, salin: e.target.value })}><option value="">Tidak menyalin</option>{options(roles.map((r) => [r.id, r.nama_role]))}</Select>
          </Field>
        </Dialog>
      )}
    </div>
  )
}